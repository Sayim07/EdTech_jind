// PowerPoint has no native viewer on phones, so the website's slide viewer is shown in the app.
import 'package:flutter/material.dart';
import 'package:webview_flutter/webview_flutter.dart';

import '../core/api.dart';
import '../core/ui.dart';

class SlidesCard extends StatelessWidget {
  const SlidesCard({super.key, required this.courseId, required this.lessonId});
  final String courseId, lessonId;
  @override
  Widget build(BuildContext context) => Card(
        child: Padding(
          padding: const EdgeInsets.all(20),
          child: Column(children: [
            const Icon(Icons.slideshow_outlined, size: 44, color: primary),
            const SizedBox(height: 10),
            FilledButton(onPressed: () => open(context, SlidesScreen(courseId: courseId, lessonId: lessonId)), child: const Text('View slides')),
          ]),
        ),
      );
}

class SlidesScreen extends StatefulWidget {
  const SlidesScreen({super.key, required this.courseId, required this.lessonId});
  final String courseId, lessonId;
  @override
  State<SlidesScreen> createState() => _SlidesScreenState();
}

class _SlidesScreenState extends State<SlidesScreen> {
  late final WebViewController _web;
  bool _signedIn = false;

  @override
  void initState() {
    super.initState();
    final home = Uri.parse(siteUrl);
    _web = WebViewController()
      ..setJavaScriptMode(JavaScriptMode.unrestricted)
      ..setBackgroundColor(Colors.black)
      ..setNavigationDelegate(NavigationDelegate(
        // The sign-in only ever goes to our own site
        onNavigationRequest: (r) {
          final to = Uri.parse(r.url);
          return to.host == home.host && to.port == home.port ? NavigationDecision.navigate : NavigationDecision.prevent;
        },
        onPageFinished: (url) async {
          // the token can only be stored once a page of our own site is loaded
          if (_signedIn || Uri.parse(url).host != home.host) return;
          _signedIn = true;
          // The token is hexadecimal, so it is safe inside the quotes
          await _web.runJavaScript("localStorage.setItem('cimindia:token', '${api.token}')");
          await _web.loadRequest(Uri.parse('$siteUrl/embed/slides/${widget.courseId}/${widget.lessonId}'));
        },
      ))
      // A small static page on the same site, used only to set the sign-in
      ..loadRequest(Uri.parse('$siteUrl/offline.html'));
  }

  @override
  void dispose() {
    _web.runJavaScript("localStorage.removeItem('cimindia:token')").ignore();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => Scaffold(
        backgroundColor: Colors.black,
        appBar: AppBar(title: const Text('Slides')),
        body: SafeArea(child: WebViewWidget(controller: _web)),
      );
}
