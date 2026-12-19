import SwiftUI
import WebKit
import UIKit

/// VectorReel iOS App (SwiftUI + WKWebView + Native Haptic Bridge)
/// Drop into an Xcode iOS App target or bundle the web assets into Resources/www.
@main
struct VectorReelApp: App {
    var body: some Scene {
        WindowGroup {
            VectorReelStageView()
                .ignoresSafeArea()
                .preferredColorScheme(.dark)
        }
    }
}

struct VectorReelStageView: UIViewRepresentable {
    var startURL: URL = URL(string: "https://fitoe.github.io/vectorreel/")!

    func makeCoordinator() -> Coordinator { Coordinator() }

    func makeUIView(context: Context) -> WKWebView {
        let contentController = WKUserContentController()
        contentController.add(context.coordinator, name: "vectorReelHaptic")

        let config = WKWebViewConfiguration()
        config.userContentController = contentController
        config.allowsInlineMediaPlayback = true
        config.mediaTypesRequiringUserActionForPlayback = []

        let webView = WKWebView(frame: .zero, configuration: config)
        webView.isOpaque = false
        webView.backgroundColor = .black
        webView.scrollView.backgroundColor = .black
        webView.scrollView.bounces = false
        webView.scrollView.contentInsetAdjustmentBehavior = .never

        if let localIndex = Bundle.main.url(forResource: "index", withExtension: "html", subdirectory: "www") {
            webView.loadFileURL(localIndex, allowingReadAccessTo: localIndex.deletingLastPathComponent())
        } else {
            webView.load(URLRequest(url: startURL))
        }
        return webView
    }

    func updateUIView(_ uiView: WKWebView, context: Context) {}

    final class Coordinator: NSObject, WKScriptMessageHandler {
        func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage) {
            guard message.name == "vectorReelHaptic" else { return }
            let style: UIImpactFeedbackGenerator.FeedbackStyle =
                (message.body as? String) == "medium" ? .medium : .light
            UIImpactFeedbackGenerator(style: style).impactOccurred()
        }
    }
}
