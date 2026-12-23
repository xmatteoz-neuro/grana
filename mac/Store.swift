import AppKit
import UniformTypeIdentifiers

struct Oops: LocalizedError { let errorDescription: String?; init(_ s: String) { errorDescription = s } }

/// Archivio su disco: archivio.json, preferenze.json, immagini/ e una copia al giorno in copie/.
final class Store {
    let root = Paths.support
    private var lib: URL { root.appendingPathComponent("archivio.json") }
    private var prefsFile: URL { root.appendingPathComponent("preferenze.json") }
    private var images: URL { root.appendingPathComponent("immagini") }
    private var copies: URL { root.appendingPathComponent("copie") }
    private(set) var prefs: [String: String] = [:]
    private var prefsWork: DispatchWorkItem?, warned = false
    private var streams: [String: (handle: FileHandle, tmp: URL, dest: URL)] = [:]
    private let fm = FileManager.default

    init() throws {
        for d in [root, images, copies] { try fm.createDirectory(at: d, withIntermediateDirectories: true, attributes: [.posixPermissions: 0o700]) }
        if let d = try? Data(contentsOf: prefsFile), let p = try? JSONDecoder().decode([String: String].self, from: d) { prefs = p }
    }

    private func valid(_ d: Data) -> Bool { (try? JSONSerialization.jsonObject(with: d)) is [String: Any] }

    func kvGet() throws -> String {
        guard fm.fileExists(atPath: lib.path) else { return "" }
        let d = try Data(contentsOf: lib); if valid(d) { return String(decoding: d, as: UTF8.self) }
        // file rovinato: si mette da parte e si riparte dalla copia più recente ancora buona
        try? fm.moveItem(at: lib, to: root.appendingPathComponent("archivio-rovinato-\(Int(Date().timeIntervalSince1970)).json"))
        for c in ((try? fm.contentsOfDirectory(at: copies, includingPropertiesForKeys: nil)) ?? []).sorted(by: { $0.path > $1.path }) {
            if let d = try? Data(contentsOf: c), valid(d) { alert(tr("L’archivio era danneggiato"), tr("Ho ripreso la copia {0}. Il file originale è rimasto nella cartella di Grana.", c.deletingPathExtension().lastPathComponent)); return String(decoding: d, as: UTF8.self) }
        }
        alert(tr("L’archivio era danneggiato"), tr("Non ci sono copie da riprendere. Il file originale è rimasto nella cartella di Grana.")); return ""
    }

    func kvPut(_ s: String) throws {
        let d = Data(s.utf8); guard valid(d) else { throw Oops(tr("Dati non validi")) }
        do {
            let f = DateFormatter(); f.locale = Locale(identifier: "en_US_POSIX"); f.dateFormat = "yyyy-MM-dd"
            let today = copies.appendingPathComponent(f.string(from: Date()) + ".json") // la prima scrittura del giorno conserva com'era prima
            if fm.fileExists(atPath: lib.path), !fm.fileExists(atPath: today.path) {
                try? fm.copyItem(at: lib, to: today)
                let all = ((try? fm.contentsOfDirectory(at: copies, includingPropertiesForKeys: nil)) ?? []).sorted { $0.path > $1.path }
                for old in all.dropFirst(14) { try? fm.removeItem(at: old) }
            }
            try d.write(to: lib, options: .atomic); warned = false
        } catch {
            if !warned { warned = true; alert(tr("Non riesco a salvare l’archivio"), error.localizedDescription) }
            throw error
        }
    }

    func setPref(_ k: String, _ v: String?) {
        prefs[k] = v; prefsWork?.cancel()
        let w = DispatchWorkItem { [weak self] in self?.flushPrefs() }; prefsWork = w
        DispatchQueue.main.asyncAfter(deadline: .now() + 0.4, execute: w)
    }
    func flushPrefs() { prefsWork?.cancel(); try? JSONEncoder().encode(prefs).write(to: prefsFile, options: .atomic) }

    private func image(_ id: String) throws -> URL {
        guard id.range(of: "^i[0-9a-f]{24}$", options: .regularExpression) != nil else { throw Oops(tr("Immagine non valida")) }
        return images.appendingPathComponent(id)
    }
    func imgGet(_ id: String) throws -> [String: String]? { let u = try image(id); guard fm.fileExists(atPath: u.path) else { return nil }; let d = try Data(contentsOf: u); return ["data": d.base64EncodedString(), "type": Self.mime(d) ?? "image/png"] }
    func imgPut(_ id: String, _ b64: String) throws { guard let d = Data(base64Encoded: b64) else { throw Oops(tr("Immagine non valida")) }; try d.write(to: image(id), options: .atomic) }
    func imgDel(_ id: String) throws { try? fm.removeItem(at: image(id)) }

    static func mime(_ d: Data) -> String? {
        guard let s = CGImageSourceCreateWithData(d as CFData, nil), CGImageSourceGetCount(s) > 0, let t = CGImageSourceGetType(s) else { return nil }
        return UTType(t as String)?.preferredMIMEType
    }

    /// Immagine scelta da un agente: solo immagini vere. Ciò che il motore non legge (HEIC, TIFF…) diventa PNG.
    func readImage(_ path: String) throws -> [String: String] {
        let u = URL(fileURLWithPath: (path as NSString).expandingTildeInPath)
        guard fm.fileExists(atPath: u.path) else { throw Oops(tr("Non trovo {0}", u.path)) }
        let d: Data; do { d = try Data(contentsOf: u) } catch { throw Oops(tr("Non posso leggere {0}: {1}", u.path, error.localizedDescription)) }
        let name = u.lastPathComponent; if u.pathExtension.lowercased() == "svg" { return ["data": d.base64EncodedString(), "type": "image/svg+xml", "name": name] }
        guard let m = Self.mime(d) else { throw Oops(tr("{0} non è un’immagine", name)) }
        if ["image/png", "image/jpeg", "image/webp"].contains(m) { return ["data": d.base64EncodedString(), "type": m, "name": name] }
        guard let img = NSImage(data: d), let t = img.tiffRepresentation, let p = NSBitmapImageRep(data: t)?.representation(using: .png, properties: [:]) else { throw Oops(tr("Non riesco a leggere {0}", name)) }
        return ["data": p.base64EncodedString(), "type": "image/png", "name": name]
    }

    // MARK: file esportati, scritti a pezzi in un file provvisorio e spostati solo alla fine

    private func open(_ dest: URL) throws -> String {
        let tmp = fm.temporaryDirectory.appendingPathComponent("grana-" + UUID().uuidString)
        guard fm.createFile(atPath: tmp.path, contents: nil) else { throw Oops(tr("Non posso scrivere il file")) }
        let id = UUID().uuidString; streams[id] = (try FileHandle(forWritingTo: tmp), tmp, dest); return id
    }
    func openPanel(name: String, window: NSWindow?, done: @escaping (Result<String?, Error>) -> Void) {
        let p = NSSavePanel(); p.nameFieldStringValue = name; p.canCreateDirectories = true; p.isExtensionHidden = false
        if let t = UTType(filenameExtension: (name as NSString).pathExtension) { p.allowedContentTypes = [t] }
        let end: (NSApplication.ModalResponse) -> Void = { [self] r in
            guard r == .OK, let u = p.url else { return done(.success(nil)) }
            done(Result { try open(u) })
        }
        if let w = window, w.isVisible { p.beginSheetModal(for: w, completionHandler: end) } else { end(p.runModal()) }
    }
    func openPath(folder: String?, name: String, ext: String) throws -> String {
        guard ["png", "jpg", "webp", "tif", "pdf", "mp4", "webm", "gif"].contains(ext) else { throw Oops(tr("Formato non previsto")) }
        let dir = folder.flatMap { $0.isEmpty ? nil : URL(fileURLWithPath: ($0 as NSString).expandingTildeInPath) } ?? fm.urls(for: .picturesDirectory, in: .userDomainMask)[0].appendingPathComponent("Grana")
        do { try fm.createDirectory(at: dir, withIntermediateDirectories: true) } catch { throw Oops(tr("Non posso usare la cartella {0}: {1}", dir.path, error.localizedDescription)) }
        let clean = name.replacingOccurrences(of: "/", with: "-").replacingOccurrences(of: ":", with: "-").trimmingCharacters(in: CharacterSet(charactersIn: ". ")), base = clean.isEmpty ? "gradiente" : String(clean.prefix(120))
        return try open(free(dir.appendingPathComponent(base + "." + ext)))
    }
    private func free(_ u: URL) -> URL { // mai sopra un file che c'è già
        var o = u, n = 2; let e = u.pathExtension, b = u.deletingPathExtension()
        while fm.fileExists(atPath: o.path) { o = URL(fileURLWithPath: b.path + "-\(n)." + e); n += 1 }
        return o
    }
    func chunk(_ id: String, _ b64: String) throws { guard let s = streams[id], let d = Data(base64Encoded: b64) else { throw Oops(tr("Scrittura interrotta")) }; try s.handle.write(contentsOf: d) }
    func end(_ id: String, replacing: Bool) throws -> String {
        guard let s = streams.removeValue(forKey: id) else { throw Oops(tr("Scrittura interrotta")) }; try s.handle.close()
        do {
            if replacing, fm.fileExists(atPath: s.dest.path) { _ = try fm.replaceItemAt(s.dest, withItemAt: s.tmp); return s.dest.path } // il pannello ha già chiesto conferma
            let d = free(s.dest); try fm.moveItem(at: s.tmp, to: d); return d.path
        } catch { try? fm.removeItem(at: s.tmp); throw error }
    }
    func abort(_ id: String) { if let s = streams.removeValue(forKey: id) { try? s.handle.close(); try? fm.removeItem(at: s.tmp) } }

    private func alert(_ t: String, _ m: String) { DispatchQueue.main.async { let a = NSAlert(); a.messageText = t; a.informativeText = m; a.runModal() } }
}
