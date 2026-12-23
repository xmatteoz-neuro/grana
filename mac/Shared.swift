import Foundation

/// Percorsi in comune tra l'app e il programmino MCP.
enum Paths {
    static let bundleID = "com.xmatteoz.grana"
    static var support: URL {
        let base = FileManager.default.homeDirectoryForCurrentUser.appendingPathComponent("Library/Application Support")
        return base.appendingPathComponent(ProcessInfo.processInfo.environment["GRANA_DATI"] ?? "Grana")  // GRANA_DATI: archivio separato per le prove
    }
    static var socket: String { support.appendingPathComponent("mcp.sock").path }
}

/// Indirizzo di un socket locale. nil se il percorso è troppo lungo per il sistema.
func unixAddress(_ path: String) -> sockaddr_un? {
    var a = sockaddr_un(); a.sun_family = sa_family_t(AF_UNIX)
    let bytes = Array(path.utf8); guard bytes.count < MemoryLayout.size(ofValue: a.sun_path) else { return nil }
    withUnsafeMutableBytes(of: &a.sun_path) { $0.copyBytes(from: bytes) }
    return a
}

func withSockaddr<T>(_ a: sockaddr_un, _ f: (UnsafePointer<sockaddr>, socklen_t) -> T) -> T {
    var a = a
    return withUnsafePointer(to: &a) { $0.withMemoryRebound(to: sockaddr.self, capacity: 1) { f($0, socklen_t(MemoryLayout<sockaddr_un>.size)) } }
}

func writeAll(_ fd: Int32, _ data: Data) -> Bool {
    data.withUnsafeBytes { p in
        var off = 0
        while off < p.count { let n = write(fd, p.baseAddress! + off, p.count - off); if n < 0 && errno == EINTR { continue }; if n <= 0 { return false }; off += n }
        return true
    }
}

/// Legge fino a un a capo. nil se la connessione si chiude prima.
func readLine(_ fd: Int32) -> Data? {
    var out = Data(), buf = [UInt8](repeating: 0, count: 65536)
    while true {
        let n = read(fd, &buf, buf.count); if n < 0 && errno == EINTR { continue }; if n <= 0 { return nil }
        if let i = buf[0..<n].firstIndex(of: 10) { out.append(contentsOf: buf[0..<i]); return out }
        out.append(contentsOf: buf[0..<n])
    }
}
