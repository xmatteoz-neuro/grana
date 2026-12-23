import Foundation

/// Ascolta sul socket locale le chiamate del programmino MCP e le passa alla pagina. Il socket è leggibile solo dall'utente.
final class AgentServer {
    typealias Handler = (_ name: String, _ args: [String: Any], _ done: @escaping (Result<String, Error>) -> Void) -> Void
    private var fd: Int32 = -1
    private let handler: Handler
    init(_ h: @escaping Handler) { handler = h }

    func start() {
        let path = Paths.socket; guard fd < 0, let a = unixAddress(path) else { return }
        unlink(path); fd = socket(AF_UNIX, SOCK_STREAM, 0); guard fd >= 0 else { return }
        let old = umask(0o177), ok = withSockaddr(a) { bind(fd, $0, $1) }; umask(old)
        guard ok == 0, listen(fd, 8) == 0 else { NSLog("Grana: socket non disponibile, %d", errno); close(fd); fd = -1; return }
        let s = fd
        Thread.detachNewThread { [weak self] in
            while true {
                let c = accept(s, nil, nil); if c < 0 { if errno == EINTR { continue }; return }
                var one: Int32 = 1; setsockopt(c, SOL_SOCKET, SO_NOSIGPIPE, &one, 4)
                Thread.detachNewThread { self?.serve(c) }
            }
        }
    }
    func stop() { if fd >= 0 { close(fd); fd = -1; unlink(Paths.socket) } }

    private func serve(_ c: Int32) {
        defer { close(c) }
        guard let line = readLine(c), let j = try? JSONSerialization.jsonObject(with: line) as? [String: Any], let name = j["name"] as? String else { return }
        let sem = DispatchSemaphore(value: 0); var out: [String: Any] = [:]
        DispatchQueue.main.async { self.handler(name, j["args"] as? [String: Any] ?? [:]) { r in
            switch r { case .success(let s): out = ["ok": s]; case .failure(let e): out = ["error": e.localizedDescription] }
            sem.signal()
        } }
        sem.wait()
        if var d = try? JSONSerialization.data(withJSONObject: out) { d.append(10); _ = writeAll(c, d) }
    }
}
