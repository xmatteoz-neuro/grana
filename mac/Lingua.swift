import Foundation

/// Lingua dell'app: quella del sistema, o quella scelta dal menu. La scelta sta dove la mette anche macOS
/// (Impostazioni, Lingua e zona, Applicazioni), quindi i due posti dicono sempre la stessa cosa. Dizionari in web/lang.
enum Lingua {
    static let all = [("it", "Italiano"), ("en", "English"), ("de", "Deutsch"), ("fr", "Français"), ("es", "Español"), ("ko", "한국어"), ("ja", "日本語"), ("zh-Hans", "简体中文")]
    static var folder = Bundle.main.resourceURL!.appendingPathComponent("web/lang")
    private(set) static var code = "it", words: [String: String] = [:]

    static func known(_ s: String) -> String? { all.first { $0.0.prefix(2) == s.prefix(2) }?.0 }
    static var chosen: String? { (UserDefaults.standard.persistentDomain(forName: Paths.bundleID)?["AppleLanguages"] as? [String])?.first.flatMap(known) }
    static func choose(_ c: String?) { if let c { UserDefaults.standard.set([c], forKey: "AppleLanguages") } else { UserDefaults.standard.removeObject(forKey: "AppleLanguages") }; load() }

    static func load() {
        CFPreferencesAppSynchronize(Paths.bundleID as CFString)
        let l = (UserDefaults.standard.volatileDomain(forName: UserDefaults.argumentDomain)["AppleLanguages"] ?? CFPreferencesCopyAppValue("AppleLanguages" as CFString, Paths.bundleID as CFString)) as? [String] ?? Locale.preferredLanguages
        code = l.lazy.compactMap(known).first ?? "en"; words = [:]
        guard code != "it", let s = try? String(contentsOf: folder.appendingPathComponent("\(code).js"), encoding: .utf8), let a = s.firstIndex(of: "{"), let b = s.lastIndex(of: "}") else { return }
        words = ((try? JSONSerialization.jsonObject(with: Data(s[a...b].utf8))) as? [String: Any])?["testi"] as? [String: String] ?? [:]
    }
}

/// La chiave è il testo italiano, come in web/lingua.js.
func tr(_ k: String, _ v: String...) -> String {
    v.enumerated().reduce(Lingua.words[k] ?? String(k.split(separator: "|")[0])) { $0.replacingOccurrences(of: "{\($1.offset)}", with: $1.element) }
}
