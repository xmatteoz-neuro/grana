import AppKit
import UniformTypeIdentifiers
import WebKit

/// La pagina sta in Resources/web e si apre con uno schema suo: origine stabile, nessun server, nessuna rete.
final class Pages: NSObject, WKURLSchemeHandler {
    let root: URL = ProcessInfo.processInfo.environment["GRANA_WEB"].map { URL(fileURLWithPath: $0) } ?? Bundle.main.resourceURL!.appendingPathComponent("web") // GRANA_WEB: per lavorare sui file senza ricostruire l'app
    private let types = ["html": "text/html; charset=utf-8", "js": "text/javascript; charset=utf-8", "css": "text/css; charset=utf-8", "json": "application/json", "woff2": "font/woff2"]
    func webView(_ w: WKWebView, start t: WKURLSchemeTask) {
        let u = t.request.url!, f = root.appendingPathComponent(u.path.isEmpty || u.path == "/" ? "index.html" : u.path).standardizedFileURL
        guard f.path.hasPrefix(root.standardizedFileURL.path + "/"), let d = try? Data(contentsOf: f) else { t.didFailWithError(URLError(.fileDoesNotExist)); return }
        t.didReceive(HTTPURLResponse(url: u, statusCode: 200, httpVersion: nil, headerFields: ["Content-Type": types[f.pathExtension] ?? "application/octet-stream", "Content-Length": "\(d.count)", "Cache-Control": "no-store", "Content-Security-Policy": "default-src 'self' blob: data: 'unsafe-inline'; connect-src 'self' blob: data:"])!)
        t.didReceive(d); t.didFinish()
    }
    func webView(_ w: WKWebView, stop t: WKURLSchemeTask) {}
}

final class Editor: NSObject, NSWindowDelegate, WKScriptMessageHandlerWithReply, WKNavigationDelegate, WKUIDelegate {
    let store: Store, window: NSWindow, web: WKWebView
    private let barHeight: CGFloat = 48
    private var mouseDown: NSEvent?, panels = Set<String>(), waiting: [(Result<Void, Error>) -> Void] = [], ready = false
    var onReady: (() -> Void)?

    init(_ s: Store) {
        store = s
        let c = WKWebViewConfiguration(); c.setURLSchemeHandler(Pages(), forURLScheme: "grana"); c.preferences.inactiveSchedulingPolicy = .none // gli agenti lavorano anche a finestra coperta
        c.preferences.isElementFullscreenEnabled = false
        web = WKWebView(frame: NSRect(x: 0, y: 0, width: 1440, height: 900), configuration: c)
        window = NSWindow(contentRect: web.frame, styleMask: [.titled, .closable, .miniaturizable, .resizable, .fullSizeContentView], backing: .buffered, defer: false)
        super.init()
        c.userContentController.addScriptMessageHandler(self, contentWorld: .page, name: "grana")
        web.navigationDelegate = self; web.uiDelegate = self; web.allowsMagnification = false; web.allowsBackForwardNavigationGestures = false; web.isInspectable = true
        web.setValue(false, forKey: "drawsBackground")
        window.title = "Grana"; window.titleVisibility = .hidden; window.titlebarAppearsTransparent = true; window.isReleasedWhenClosed = false; window.tabbingMode = .disallowed
        window.minSize = NSSize(width: 900, height: 600); window.contentView = web; window.delegate = self; window.collectionBehavior = [.fullScreenPrimary]
        window.backgroundColor = NSColor(name: nil) { $0.bestMatch(from: [.aqua, .darkAqua]) == .darkAqua ? NSColor(white: 0x1d / 255, alpha: 1) : NSColor(white: 0xf6 / 255, alpha: 1) }
        window.center(); window.setFrameAutosaveName("editor"); placeLights()
        NSEvent.addLocalMonitorForEvents(matching: .leftMouseDown) { [weak self] e in self?.mouseDown = e; return e }
        load()
    }

    private func load() {
        ready = false; let u = web.configuration.userContentController; u.removeAllUserScripts()
        let p = (try? JSONEncoder().encode(store.prefs)).map { String(decoding: $0, as: UTF8.self) } ?? "{}"
        u.addUserScript(WKUserScript(source: "window.__granaPrefs = \(p); window.__granaLingua = '\(Lingua.code)'", injectionTime: .atDocumentStart, forMainFrameOnly: true))
        web.load(URLRequest(url: URL(string: "grana://app/index.html")!))
    }

    func reload() { flush { self.load() } } // per cambiare lingua: il lavoro aperto riparte dalle preferenze

    // MARK: finestra

    private func placeLights() { // i tre pulsanti stanno al centro della barra di Grana
        guard !window.styleMask.contains(.fullScreen), let c = window.standardWindowButton(.closeButton), let bar = c.superview?.superview else { return }
        var f = bar.frame; f.size.height = barHeight; f.origin.y = window.frame.height - barHeight; bar.frame = f
        for (i, k) in [NSWindow.ButtonType.closeButton, .miniaturizeButton, .zoomButton].enumerated() { if let b = window.standardWindowButton(k) { b.setFrameOrigin(NSPoint(x: 18 + CGFloat(i) * 20, y: (barHeight - b.frame.height) / 2)) } }
    }
    func windowDidResize(_ n: Notification) { placeLights() }
    func windowDidBecomeKey(_ n: Notification) { placeLights() }
    func windowDidResignKey(_ n: Notification) { placeLights() }
    func windowDidChangeBackingProperties(_ n: Notification) { placeLights() }
    func windowWillEnterFullScreen(_ n: Notification) { js("document.documentElement.classList.add('full')") }
    func windowDidExitFullScreen(_ n: Notification) { js("document.documentElement.classList.remove('full')"); placeLights() }
    func show() { window.makeKeyAndOrderFront(nil); window.makeFirstResponder(web) }

    // MARK: pagina

    func js(_ s: String) { web.evaluateJavaScript(s + ";0", completionHandler: nil) }
    func command(_ name: String, _ arg: String? = nil) { if !window.isVisible { show() }; js("GranaApp.cmd.\(name)(\(arg ?? ""))") }
    func agent(_ name: String, _ args: [String: Any], _ done: @escaping (Result<String, Error>) -> Void) {
        web.callAsyncJavaScript("try { return { ok: await GranaAgent.call(name, args) } } catch (e) { return { error: String(e?.message || e) } }", arguments: ["name": name, "args": args], in: nil, in: .page) { r in
            switch r {
            case .success(let v): let o = v as? [String: String] ?? [:]; done(o["ok"].map { .success($0) } ?? .failure(Oops(o["error"] ?? "risposta vuota")))
            case .failure(let e): done(.failure(e))
            }
        }
    }
    func open(_ u: URL) {
        guard ready else { let old = onReady; onReady = { old?(); self.open(u) }; return }
        guard let d = try? Data(contentsOf: u) else { NSSound.beep(); return }
        show(); web.callAsyncJavaScript("await GranaApp.ready; await GranaApp.cmd.file(name, data)", arguments: ["name": u.lastPathComponent, "data": d.base64EncodedString()], in: nil, in: .page) { _ in }
        NSDocumentController.shared.noteNewRecentDocumentURL(u)
    }
    func flush(_ done: @escaping () -> Void) {
        var once = false; let end = { if !once { once = true; self.store.flushPrefs(); done() } }
        web.callAsyncJavaScript("await GranaApp.cmd.quit()", arguments: [:], in: nil, in: .page) { _ in end() }
        DispatchQueue.main.asyncAfter(deadline: .now() + 4, execute: end)
    }

    func webView(_ w: WKWebView, didFinish n: WKNavigation!) {
        web.callAsyncJavaScript("await GranaApp.ready", arguments: [:], in: nil, in: .page) { [self] _ in ready = true; let f = onReady; onReady = nil; f?() }
        if window.styleMask.contains(.fullScreen) { js("document.documentElement.classList.add('full')") }
    }
    func webViewWebContentProcessDidTerminate(_ w: WKWebView) { load() } // il lavoro aperto è nelle preferenze: si riparte da lì
    func webView(_ w: WKWebView, decidePolicyFor a: WKNavigationAction, decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        if let u = a.request.url, u.scheme != "grana" { if ["http", "https"].contains(u.scheme), a.navigationType == .linkActivated { NSWorkspace.shared.open(u) }; return decisionHandler(.cancel) }
        decisionHandler(.allow)
    }
    func webView(_ w: WKWebView, runOpenPanelWith p: WKOpenPanelParameters, initiatedByFrame f: WKFrameInfo, completionHandler: @escaping ([URL]?) -> Void) {
        let o = NSOpenPanel(); o.allowsMultipleSelection = p.allowsMultipleSelection; o.canChooseDirectories = false
        w.callAsyncJavaScript("return window.__pick || ''", arguments: [:], in: nil, in: .page) { r in // native.js annota quale campo ha aperto il pannello
            if case .success(let v) = r, let s = v as? String { o.allowedContentTypes = s == "fjson" ? [.json, UTType(filenameExtension: "grana") ?? .json] : [.image] }
            o.beginSheetModal(for: self.window) { completionHandler($0 == .OK ? o.urls : nil) }
        }
    }

    // MARK: chiamate dalla pagina (native.js)

    func userContentController(_ u: WKUserContentController, didReceive m: WKScriptMessage, replyHandler: @escaping (Any?, String?) -> Void) {
        guard m.frameInfo.isMainFrame, m.frameInfo.request.url?.scheme == "grana", let b = m.body as? [String: Any], let op = b["op"] as? String else { return replyHandler(nil, "richiesta non valida") }
        let s = { (k: String) in b[k] as? String ?? "" }
        do {
            switch op {
            case "pref": store.setPref(s("k"), b["v"] as? String); replyHandler(nil, nil)
            case "kvGet": replyHandler(try store.kvGet(), nil)
            case "kvPut": try store.kvPut(s("v")); replyHandler(nil, nil)
            case "imgGet": replyHandler(try store.imgGet(s("id")), nil)
            case "imgPut": try store.imgPut(s("id"), s("data")); replyHandler(nil, nil)
            case "imgDel": try store.imgDel(s("id")); replyHandler(nil, nil)
            case "readImage": replyHandler(try store.readImage(s("path")), nil)
            case "savePanel": store.openPanel(name: s("name"), window: window) { [self] r in switch r { case .success(let id): if let id { panels.insert(id) }; replyHandler(id, nil); case .failure(let e): replyHandler(nil, e.localizedDescription) } }
            case "openPath": replyHandler(["id": try store.openPath(folder: b["folder"] as? String, name: s("name"), ext: s("ext"))], nil)
            case "chunk": try store.chunk(s("id"), s("data")); replyHandler(nil, nil)
            case "end": replyHandler(try store.end(s("id"), replacing: panels.remove(s("id")) != nil), nil)
            case "abort": panels.remove(s("id")); store.abort(s("id")); replyHandler(nil, nil)
            case "copyPNG":
                guard let d = Data(base64Encoded: s("data")) else { throw Oops(tr("Immagine non valida")) }
                let p = NSPasteboard.general; p.clearContents(); p.setData(d, forType: .png); if let t = NSImage(data: d)?.tiffRepresentation { p.setData(t, forType: .tiff) }; replyHandler(nil, nil)
            case "drag": if let e = mouseDown, NSEvent.pressedMouseButtons & 1 == 1 { window.performDrag(with: e) }; replyHandler(nil, nil)
            case "titleDouble":
                switch UserDefaults.standard.string(forKey: "AppleActionOnDoubleClick") { case "Minimize": window.miniaturize(nil); case "None": break; default: window.zoom(nil) }
                replyHandler(nil, nil)
            default: replyHandler(nil, "operazione sconosciuta: \(op)")
            }
        } catch { replyHandler(nil, error.localizedDescription) }
    }
}

final class AppDelegate: NSObject, NSApplicationDelegate, NSMenuItemValidation {
    var editor: Editor!, server: AgentServer!, background = false

    func applicationWillFinishLaunching(_ n: Notification) {
        if let other = NSRunningApplication.runningApplications(withBundleIdentifier: Paths.bundleID).first(where: { $0 != .current }), ProcessInfo.processInfo.environment["GRANA_DATI"] == nil { other.activate(); exit(0) } // due Grana aperte si pesterebbero l'archivio
        Lingua.load()
        do { editor = Editor(try Store()) } catch { let a = NSAlert(); a.messageText = tr("Grana non riesce ad aprire la sua cartella"); a.informativeText = error.localizedDescription; a.runModal(); exit(1) }
        server = AgentServer { [unowned self] in editor.agent($0, $1, $2) }
        let f = editor.onReady; editor.onReady = { [unowned self] in f?(); server.start() }
        NSApp.mainMenu = menu()
    }
    func applicationDidFinishLaunching(_ n: Notification) { if NSApp.isActive { editor.show() } else { editor.window.orderFront(nil) } }
    func applicationShouldTerminateAfterLastWindowClosed(_ a: NSApplication) -> Bool { false }
    func applicationShouldHandleReopen(_ a: NSApplication, hasVisibleWindows v: Bool) -> Bool { editor.show(); return false }
    func application(_ a: NSApplication, open urls: [URL]) { urls.last.map(editor.open) }
    func applicationShouldTerminate(_ a: NSApplication) -> NSApplication.TerminateReply { server.stop(); editor.flush { a.reply(toApplicationShouldTerminate: true) }; return .terminateLater }
    func applicationSupportsSecureRestorableState(_ a: NSApplication) -> Bool { true }

    // MARK: menu

    @objc func cmd(_ i: NSMenuItem) { let p = (i.representedObject as! String).split(separator: ":", maxSplits: 1).map(String.init); editor.command(p[0], p.count > 1 ? "'\(p[1])'" : nil) }
    @objc func language(_ i: NSMenuItem) { let c = i.representedObject as? String; guard c != Lingua.chosen else { return }
        editor.web.evaluateJavaScript("GranaApp.busy") { [self] busy, _ in // a metà di un'esportazione si aspetta: ricaricare la butterebbe via
            if busy as? Bool == true { NSSound.beep(); return }; Lingua.choose(c); NSApp.mainMenu = menu(); editor.reload()
        }
    }
    @objc func showWindow() { editor.show() }
    @objc func showData() { NSWorkspace.shared.open(editor.store.root) }
    func validateMenuItem(_ i: NSMenuItem) -> Bool { true }
    @objc func about() { NSApp.orderFrontStandardAboutPanel(options: [.credits: NSAttributedString(string: tr("Gradienti con grana, texture e materiali.\nCarattere Archivo, licenza OFL."), attributes: [.font: NSFont.systemFont(ofSize: 11), .foregroundColor: NSColor.secondaryLabelColor, .paragraphStyle: { let p = NSMutableParagraphStyle(); p.alignment = .center; return p }()])]) }
    @objc func connect() {
        let tool = Bundle.main.bundleURL.appendingPathComponent("Contents/Helpers/grana-mcp").path, a = NSAlert()
        a.messageText = tr("Collega Grana ai tuoi agenti")
        a.informativeText = tr("Grana ha un server MCP sul tuo Mac. Per Claude Code copia il comando e incollalo nel Terminale; per Claude Desktop e gli altri copia la configurazione e aggiungila ai loro server MCP.\n\nPoi basta chiedere: se Grana è chiusa, si apre da sola.")
        a.addButton(withTitle: tr("Copia il comando")); a.addButton(withTitle: tr("Copia la configurazione")); a.addButton(withTitle: tr("Chiudi"))
        let r = a.runModal(), p = NSPasteboard.general
        if r == .alertFirstButtonReturn { p.clearContents(); p.setString("claude mcp add --scope user grana -- \"\(tool)\"", forType: .string) }
        if r == .alertSecondButtonReturn { p.clearContents(); p.setString("{\n  \"mcpServers\": {\n    \"grana\": { \"command\": \"\(tool)\" }\n  }\n}", forType: .string) }
    }

    private func menu() -> NSMenu {
        let bar = NSMenu()
        func sub(_ t: String, _ items: [NSMenuItem]) -> NSMenu { let i = NSMenuItem(), m = NSMenu(title: t); m.items = items; i.submenu = m; bar.addItem(i); return m }
        func c(_ t: String, _ name: String, _ key: String = "", _ mods: NSEvent.ModifierFlags = .command) -> NSMenuItem { let i = NSMenuItem(title: t, action: #selector(cmd), keyEquivalent: key); i.keyEquivalentModifierMask = mods; i.target = self; i.representedObject = name; return i }
        func s(_ t: String, _ a: Selector, _ key: String = "", _ mods: NSEvent.ModifierFlags = .command, _ target: AnyObject? = nil) -> NSMenuItem { let i = NSMenuItem(title: t, action: a, keyEquivalent: key); i.keyEquivalentModifierMask = mods; i.target = target; return i }
        func lang(_ code: String?, _ t: String, _ on: Bool) -> NSMenuItem { let i = NSMenuItem(title: t, action: #selector(language), keyEquivalent: ""); i.target = self; i.representedObject = code; i.state = on ? .on : .off; return i }
        let line = { NSMenuItem.separator() }, services = NSMenuItem(title: tr("Servizi"), action: nil, keyEquivalent: ""); services.submenu = NSMenu(); NSApp.servicesMenu = services.submenu
        let langs = NSMenuItem(title: tr("Lingua"), action: nil, keyEquivalent: ""), chosen = Lingua.chosen; langs.submenu = NSMenu()
        langs.submenu!.items = [(nil as String?, tr("Come il sistema"))].map { lang($0.0, $0.1, chosen == nil) } + [line()] + Lingua.all.map { lang($0.0, $0.1, $0.0 == chosen) }
        _ = sub("Grana", [s(tr("Informazioni su Grana"), #selector(about), "", .command, self), line(), s(tr("Collega agli agenti…"), #selector(connect), "", .command, self), s(tr("Mostra i dati nel Finder"), #selector(showData), "", .command, self), langs, line(), services, line(), s(tr("Nascondi Grana"), #selector(NSApplication.hide), "h"), s(tr("Nascondi altre"), #selector(NSApplication.hideOtherApplications), "h", [.command, .option]), s(tr("Mostra tutte"), #selector(NSApplication.unhideAllApplications)), line(), s(tr("Esci da Grana"), #selector(NSApplication.terminate), "q")])
        _ = sub(tr("File|menu"), [c(tr("Apri progetto o copia…"), "open", "o"), c(tr("Immagine di sfondo…"), "image", "i", [.command, .shift]), line(), c(tr("Salva nell’archivio"), "save", "s"), c(tr("Salva come nuovo"), "saveAs", "s", [.command, .shift]), c(tr("Salva progetto su disco…"), "project"), c(tr("Copia di sicurezza dell’archivio…"), "backup"), line(), c(tr("Esporta…"), "export", "e"), c(tr("Copia immagine"), "copyImage", "c", [.command, .shift]), line(), s(tr("Chiudi finestra"), #selector(NSWindow.performClose), "w")])
        _ = sub(tr("Modifica"), [c(tr("Annulla"), "undo", "z"), c(tr("Ripeti"), "redo", "z", [.command, .shift]), line(), s(tr("Taglia"), #selector(NSText.cut), "x"), s(tr("Copia"), #selector(NSText.copy(_:)), "c"), s(tr("Incolla"), #selector(NSText.paste), "v"), s(tr("Seleziona tutto"), #selector(NSText.selectAll), "a"), line(), c(tr("Genera variante"), "vary", "r")])
        _ = sub(tr("Vista"), [c(tr("Archivio"), "archive", "l"), line()] + [("Modelli", "modelli"), ("Gradiente", "gradiente"), ("Texture", "texture"), ("Movimento", "movimento"), ("Esporta", "esporta")].enumerated().map { c(tr($1.0), "tab:" + $1.1, "\($0 + 1)") } + [line(), c(tr("Riproduci o ferma"), "play", "p"), c(tr("Mostra o nascondi le maniglie"), "hands"), line(), c(tr("Ingrandisci"), "zin", "+"), c(tr("Riduci"), "zout", "-"), c(tr("Adatta alla finestra"), "fit", "0"), c(tr("Pixel reali"), "full", "0", [.command, .option]), line(), s(tr("A tutto schermo"), #selector(NSWindow.toggleFullScreen), "f", [.command, .control])])
        NSApp.windowsMenu = sub(tr("Finestra"), [s(tr("Riduci a icona"), #selector(NSWindow.performMiniaturize), "m"), s(tr("Ridimensiona"), #selector(NSWindow.performZoom)), line(), s(tr("Mostra Grana"), #selector(showWindow), "", .command, self)])
        return bar
    }
}

let app = NSApplication.shared, delegate = AppDelegate()
app.delegate = delegate; app.run()
