import ExpoModulesCore
import WidgetKit

/// App Group shared with the widget extension.
/// AltStore registers groups per Apple ID by appending the team ID (group.com.aarthav.tempo.ABCDE12345)
/// and records the real name in Info.plist under "ALTAppGroups", so read that first.
enum TempoAppGroup {
  static let base = "group.com.aarthav.tempo"

  static var id: String {
    if let groups = Bundle.main.object(forInfoDictionaryKey: "ALTAppGroups") as? [String],
       let match = groups.first(where: { $0.hasPrefix(base) }) {
      return match
    }
    return base
  }
}

public class TempoWidgetBridgeModule: Module {
  public func definition() -> ModuleDefinition {
    Name("TempoWidgetBridge")

    Function("setSnapshot") { (json: String) -> Bool in
      guard let defaults = UserDefaults(suiteName: TempoAppGroup.id) else { return false }
      defaults.set(json, forKey: "snapshot")
      WidgetCenter.shared.reloadAllTimelines()
      return true
    }
  }
}
