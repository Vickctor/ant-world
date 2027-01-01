// The game in Safari's own engine (M11-04): a WKWebView in a window behind the others, with
// nothing kept after it. Safari itself could only be driven with a setting of the user's.
//
//   swift tools/safari/smoke.swift <base url> <folder for the pictures>
//
// Prints one line of JSON: what each step found, and the page's errors.
import AppKit
import WebKit

let base = CommandLine.arguments[1]
let folder = CommandLine.arguments[2]

/// Kept in every page: its errors, and a way to wait for an element.
let helpers = """
window.__errors = [];
addEventListener('error', (e) => __errors.push(String(e.message)));
addEventListener('unhandledrejection', (e) => __errors.push(String(e.reason)));
const logged = console.error;
console.error = (...words) => { __errors.push(words.join(' ')); logged(...words); };
window.__at = (id) => document.querySelector(`[data-testid="${id}"]`);
window.__until = async (found, ms = 60000) => {
  for (const from = performance.now(); performance.now() - from < ms; ) {
    const it = found();
    if (it) return it;
    await new Promise((next) => setTimeout(next, 100));
  }
  throw new Error('not found: ' + found);
};
window.__fps = () => new Promise((resolve) => {
  const from = performance.now();
  let frames = 0;
  const count = (now) => {
    frames++;
    if (now - from < 4000) requestAnimationFrame(count);
    else resolve(Math.round((frames * 1000) / (now - from)));
  };
  requestAnimationFrame(count);
});
"""

@MainActor
final class Smoke {
  let view: WKWebView
  let window: NSWindow

  init() {
    let size = NSRect(x: 0, y: 0, width: 1440, height: 900)
    let setup = WKWebViewConfiguration()
    setup.websiteDataStore = .nonPersistent()
    setup.userContentController.addUserScript(
      WKUserScript(source: helpers, injectionTime: .atDocumentStart, forMainFrameOnly: true))
    view = WKWebView(frame: size, configuration: setup)
    // Drawn at full speed although the other windows cover it.
    if view.responds(to: NSSelectorFromString("_setWindowOcclusionDetectionEnabled:")) {
      view.setValue(false, forKey: "windowOcclusionDetectionEnabled")
    }
    window = NSWindow(
      contentRect: size, styleMask: [.borderless], backing: .buffered, defer: false)
    window.contentView = view
    window.orderBack(nil)
  }

  func open(_ path: String) async throws {
    view.load(URLRequest(url: URL(string: base + path)!))
    try await Task.sleep(for: .seconds(1))
  }

  func ask(_ script: String) async throws -> Any? {
    try await view.callAsyncJavaScript(script, contentWorld: .page)
  }

  func picture(_ name: String) async throws {
    let image = try await view.takeSnapshot(configuration: nil)
    let bitmap = NSBitmapImageRep(data: image.tiffRepresentation!)!
    try bitmap.representation(using: .png, properties: [:])!
      .write(to: URL(fileURLWithPath: folder + "/" + name))
  }

  func run() async throws -> [String: Any] {
    var found: [String: Any] = [:]
    try await open("/?debug&seed=42&phase=established&nest=ready&ants=300")
    found["loadSeconds"] = try await ask(
      """
      await __until(() => __at('start-loading'));
      await __until(() => !__at('start-loading'), 120000);
      return Math.round(performance.now() / 1000);
      """)
    found["forestFps"] = try await ask("return await __fps()")
    try await picture("safari-forest.png")
    found["view"] = try await ask(
      """
      __at('view-to-slice').click();
      await __until(() => __at('view-switch').dataset.view === 'slice');
      return __at('view-switch').dataset.view;
      """)
    found["nestFps"] = try await ask("return await __fps()")
    try await picture("safari-nest.png")
    found["report"] = try await ask(
      """
      __at('settings-open').click();
      return (await __until(() => __at('feedback-report'))).textContent;
      """)
    found["errors"] = try await ask("return __errors")

    // The colony just left is offered again, and goes on.
    try await open("/")
    found["kept"] = try await ask(
      """
      (await __until(() => __at('start-continue'))).click();
      await __until(() => __at('hud-phase'));
      return true;
      """)
    found["lateErrors"] = try await ask("return __errors")
    return found
  }
}

let app = NSApplication.shared
app.setActivationPolicy(.accessory)
Task { @MainActor in
  do {
    let found = try await Smoke().run()
    let json = try JSONSerialization.data(withJSONObject: found, options: [.sortedKeys])
    print(String(data: json, encoding: .utf8)!)
    exit(0)
  } catch {
    FileHandle.standardError.write(Data("\(error)\n".utf8))
    exit(1)
  }
}
app.run()
