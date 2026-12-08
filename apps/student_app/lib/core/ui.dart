// Theme, small shared widgets and formatting.
import 'package:flutter/material.dart';
import 'package:url_launcher/url_launcher.dart';

import 'api.dart';

const navy = Color(0xFF0B1433);
const primary = Color(0xFF132858);
const brand = Color(0xFFC1121F);
const gold = Color(0xFFC9A24B);
const paper = Color(0xFFF7F8FB);
const muted = Color(0xFF5A6072);
const line = Color(0xFFE2E4EC);
const success = Color(0xFF1B7F4B);

ThemeData cimTheme() {
  final scheme = ColorScheme.fromSeed(seedColor: primary).copyWith(primary: primary, secondary: brand, surface: Colors.white);
  OutlineInputBorder border(Color c, [double w = 1]) => OutlineInputBorder(borderRadius: BorderRadius.circular(10), borderSide: BorderSide(color: c, width: w));
  return ThemeData(
    colorScheme: scheme,
    scaffoldBackgroundColor: paper,
    appBarTheme: const AppBarTheme(backgroundColor: Colors.white, foregroundColor: navy, elevation: 0, scrolledUnderElevation: 1, centerTitle: false),
    cardTheme: CardThemeData(
      color: Colors.white,
      elevation: 0,
      margin: EdgeInsets.zero,
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14), side: const BorderSide(color: line)),
    ),
    filledButtonTheme: FilledButtonThemeData(
      style: FilledButton.styleFrom(minimumSize: const Size(64, 48), shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10))),
    ),
    outlinedButtonTheme: OutlinedButtonThemeData(
      style: OutlinedButton.styleFrom(minimumSize: const Size(64, 48), shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10))),
    ),
    inputDecorationTheme: InputDecorationTheme(
      filled: true,
      fillColor: Colors.white,
      border: border(line),
      enabledBorder: border(line),
      focusedBorder: border(primary, 2),
    ),
  );
}

void toast(BuildContext context, Object message) {
  if (!context.mounted) return;
  ScaffoldMessenger.of(context)
    ..hideCurrentSnackBar()
    ..showSnackBar(SnackBar(content: Text('$message')));
}

/// Runs an action and shows its error, if any. True when it worked.
Future<bool> attempt(BuildContext context, Future<void> Function() action) async {
  try {
    await action();
    return true;
  } catch (e) {
    if (context.mounted) toast(context, e);
    return false;
  }
}

Future<T?> open<T>(BuildContext context, Widget screen) => Navigator.of(context).push<T>(MaterialPageRoute(builder: (_) => screen));

Future<void> openLink(BuildContext context, String url) async {
  final ok = await launchUrl(Uri.parse(url), mode: LaunchMode.externalApplication);
  if (!ok && context.mounted) toast(context, 'Could not open $url');
}

String money(Object? value) {
  final n = (value as num?) ?? 0;
  if (n == 0) return 'Free';
  return '₹${n == n.roundToDouble() ? n.round() : n.toStringAsFixed(2)}';
}

const _months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

String date(Object? value, {bool time = false}) {
  final DateTime? d = value is num ? DateTime.fromMillisecondsSinceEpoch(value.toInt()) : DateTime.tryParse('${value ?? ''}')?.toLocal();
  if (d == null) return '';
  final day = '${d.day} ${_months[d.month - 1]} ${d.year}';
  if (!time) return day;
  final hour = d.hour % 12 == 0 ? 12 : d.hour % 12;
  return '$day, $hour:${d.minute.toString().padLeft(2, '0')} ${d.hour < 12 ? 'am' : 'pm'}';
}

/// Loads something, with a spinner, an error with "Try again", and pull to refresh.
class Load<T> extends StatefulWidget {
  const Load({super.key, required this.future, required this.builder});
  final Future<T> Function() future;
  final Widget Function(BuildContext context, T data, Future<void> Function() reload) builder;
  @override
  State<Load<T>> createState() => _LoadState<T>();
}

class _LoadState<T> extends State<Load<T>> {
  T? _data;
  Object? _error;
  bool _loading = true;

  @override
  void initState() {
    super.initState();
    _reload();
  }

  Future<void> _reload() async {
    try {
      final data = await widget.future();
      if (!mounted) return;
      setState(() {
        _data = data;
        _error = null;
        _loading = false;
      });
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _error = e;
        _loading = false;
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    if (_loading) return const Center(child: CircularProgressIndicator());
    if (_error != null) {
      return Center(
        child: Padding(
          padding: const EdgeInsets.all(32),
          child: Column(mainAxisSize: MainAxisSize.min, children: [
            Text('$_error', textAlign: TextAlign.center),
            const SizedBox(height: 16),
            OutlinedButton(
              onPressed: () {
                setState(() => _loading = true);
                _reload();
              },
              child: const Text('Try again'),
            ),
          ]),
        ),
      );
    }
    return RefreshIndicator(onRefresh: _reload, child: widget.builder(context, _data as T, _reload));
  }
}

/// The usual scrolling page body.
class PageList extends StatelessWidget {
  const PageList({super.key, required this.children});
  final List<Widget> children;
  @override
  Widget build(BuildContext context) => ListView(
        physics: const AlwaysScrollableScrollPhysics(),
        padding: EdgeInsets.fromLTRB(16, 16, 16, 32 + MediaQuery.paddingOf(context).bottom),
        children: children,
      );
}

class Heading extends StatelessWidget {
  const Heading(this.text, {super.key, this.trailing});
  final String text;
  final Widget? trailing;
  @override
  Widget build(BuildContext context) => Padding(
        padding: const EdgeInsets.only(top: 20, bottom: 10),
        child: Row(children: [
          Expanded(child: Text(text, style: const TextStyle(fontSize: 18, fontWeight: FontWeight.w800, color: navy))),
          ?trailing,
        ]),
      );
}

class Empty extends StatelessWidget {
  const Empty(this.text, {super.key, this.action});
  final String text;
  final Widget? action;
  @override
  Widget build(BuildContext context) => Padding(
        padding: const EdgeInsets.symmetric(vertical: 28, horizontal: 16),
        child: Column(children: [
          Text(text, textAlign: TextAlign.center, style: const TextStyle(color: muted)),
          if (action != null) Padding(padding: const EdgeInsets.only(top: 14), child: action),
        ]),
      );
}

/// A tappable row inside a bordered card.
class Row2 extends StatelessWidget {
  const Row2({super.key, required this.title, this.subtitle, this.leading, this.trailing, this.onTap});
  final String title;
  final String? subtitle;
  final Widget? leading, trailing;
  final VoidCallback? onTap;
  @override
  Widget build(BuildContext context) => Padding(
        padding: const EdgeInsets.only(bottom: 8),
        child: Card(
          clipBehavior: Clip.antiAlias,
          child: ListTile(
            leading: leading,
            title: Text(title, style: const TextStyle(fontWeight: FontWeight.w700)),
            subtitle: subtitle == null || subtitle!.isEmpty ? null : Text(subtitle!),
            trailing: trailing ?? (onTap == null ? null : const Icon(Icons.chevron_right)),
            onTap: onTap,
          ),
        ),
      );
}

/// A course or series picture, or a plain navy panel when there is none.
class Cover extends StatelessWidget {
  const Cover(this.url, {super.key, this.icon = Icons.menu_book_outlined});
  final String? url;
  final IconData icon;
  @override
  Widget build(BuildContext context) {
    final fallback = ColoredBox(color: primary, child: Center(child: Icon(icon, color: gold, size: 36)));
    final address = url;
    return AspectRatio(
      aspectRatio: 16 / 9,
      child: address == null || address.isEmpty
          ? fallback
          : Image.network(
              address.startsWith('/') ? '$siteUrl$address' : Api.resolve(address),
              fit: BoxFit.cover,
              errorBuilder: (_, _, _) => fallback,
            ),
    );
  }
}
