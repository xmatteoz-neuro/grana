import Foundation

// grana-mcp: parla MCP su stdin/stdout e passa le chiamate a Grana. Se l'app è chiusa la apre da sola, senza portarla davanti.

signal(SIGPIPE, SIG_IGN)
let app = URL(fileURLWithPath: CommandLine.arguments[0]).resolvingSymlinksInPath() // …/Grana.app/Contents/Helpers/grana-mcp
let exe = Bundle.main.executableURL?.resolvingSymlinksInPath() ?? app
let contents = exe.deletingLastPathComponent().deletingLastPathComponent(), bundle = contents.deletingLastPathComponent()
let version = (NSDictionary(contentsOf: contents.appendingPathComponent("Info.plist"))?["CFBundleShortVersionString"] as? String) ?? "1.0"
let catalog = (try? JSONSerialization.jsonObject(with: Data(contentsOf: contents.appendingPathComponent("Resources/web/tools.json")))) as? [String: Any] ?? [:]
let english = (try? JSONSerialization.jsonObject(with: Data(contentsOf: contents.appendingPathComponent("Resources/web/lang/tools.en.json")))) as? [String: String] ?? [:]
/// I titoli seguono la lingua dell'app; le descrizioni, che leggono gli agenti, sono in italiano o in inglese.
func localized(_ o: Any, _ key: String = "") -> Any {
    if let d = o as? [String: Any] { return Dictionary(uniqueKeysWithValues: d.map { ($0, localized($1, $0)) }) }
    if let l = o as? [Any] { return key == "enum" || key == "required" ? l : l.map { localized($0) } }
    guard let s = o as? String, Lingua.code != "it" else { return o }
    return key == "title" ? tr(s) : key == "description" || key == "instructions" ? english[s] ?? s : s
}
let out = NSLock(), calls = DispatchQueue(label: "chiamate")

func send(_ o: [String: Any]) {
    var m = o; m["jsonrpc"] = "2.0"; guard var d = try? JSONSerialization.data(withJSONObject: m, options: .withoutEscapingSlashes) else { return }
    d.append(10); out.lock(); _ = writeAll(1, d); out.unlock()
}
func connected() -> Int32? {
    guard let a = unixAddress(Paths.socket) else { return nil }
    let s = socket(AF_UNIX, SOCK_STREAM, 0); if s < 0 { return nil }
    if withSockaddr(a, { connect(s, $0, $1) }) == 0 { return s }
    close(s); return nil
}
func reach() throws -> Int32 {
    if let s = connected() { return s }
    let p = Process(); p.executableURL = URL(fileURLWithPath: "/usr/bin/open"); p.arguments = ["-g", bundle.path]
    p.standardOutput = FileHandle.nullDevice; p.standardError = FileHandle.nullDevice; try p.run(); p.waitUntilExit()
    for _ in 0..<150 { usleep(200_000); if let s = connected() { return s } }
    throw NSError(domain: "grana", code: 1, userInfo: [NSLocalizedDescriptionKey: tr("Grana non si apre. Aprila a mano e riprova.")])
}
func call(_ name: String, _ args: [String: Any]) -> [String: Any] {
    do {
        let s = try reach(); defer { close(s) }
        var d = try JSONSerialization.data(withJSONObject: ["name": name, "args": args]); d.append(10)
        guard writeAll(s, d), let line = readLine(s), let r = try JSONSerialization.jsonObject(with: line) as? [String: Any] else { throw NSError(domain: "grana", code: 2, userInfo: [NSLocalizedDescriptionKey: tr("Grana si è chiusa durante l’operazione.")]) }
        if let e = r["error"] as? String { return ["content": [["type": "text", "text": e]], "isError": true] }
        let o = try JSONSerialization.jsonObject(with: Data((r["ok"] as? String ?? "{}").utf8)) as? [String: Any] ?? [:]
        var c: [[String: Any]] = [["type": "text", "text": o["testo"] ?? ""]]
        if let i = o["immagine"] as? [String: String] { c.append(["type": "image", "data": i["data"] ?? "", "mimeType": i["mime"] ?? "image/jpeg"]) }
        return ["content": c]
    } catch { return ["content": [["type": "text", "text": error.localizedDescription]], "isError": true] }
}

Lingua.folder = contents.appendingPathComponent("Resources/web/lang"); Lingua.load()
while let line = Swift.readLine(strippingNewline: true) {
    if line.isEmpty { continue }
    guard let m = (try? JSONSerialization.jsonObject(with: Data(line.utf8))) as? [String: Any] else { send(["id": NSNull(), "error": ["code": -32700, "message": "JSON non valido"]]); continue }
    guard let id = m["id"], let method = m["method"] as? String else { continue } // notifiche: niente risposta
    let p = m["params"] as? [String: Any] ?? [:]
    switch method {
    case "initialize":
        let known = ["2024-11-05", "2025-03-26", "2025-06-18", "2025-11-25"], v = p["protocolVersion"] as? String ?? ""
        send(["id": id, "result": ["protocolVersion": known.contains(v) ? v : "2025-06-18", "capabilities": ["tools": [String: Any]()], "serverInfo": ["name": "grana", "title": "Grana", "version": version], "instructions": localized(catalog["instructions"] ?? "", "instructions")]])
    case "ping": send(["id": id, "result": [String: Any]()])
    case "tools/list": send(["id": id, "result": ["tools": localized(catalog["tools"] ?? [Any]())]])
    case "tools/call":
        let name = p["name"] as? String ?? "", args = p["arguments"] as? [String: Any] ?? [:]
        calls.async { send(["id": id, "result": call(name, args)]) }
    default: send(["id": id, "error": ["code": -32601, "message": "Metodo non previsto: \(method)"]])
    }
}
calls.sync {} // stdin chiuso: si finisce ciò che è in corso
