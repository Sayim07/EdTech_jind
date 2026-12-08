import 'package:flutter/material.dart';

import 'core/api.dart';
import 'core/ui.dart';
import 'screens/auth.dart';
import 'screens/explore.dart';
import 'screens/home.dart';
import 'screens/practice.dart';
import 'screens/profile.dart';

void main() {
  WidgetsFlutterBinding.ensureInitialized();
  api.start();
  runApp(const CimApp());
}

final navigatorKey = GlobalKey<NavigatorState>();

class CimApp extends StatefulWidget {
  const CimApp({super.key});
  @override
  State<CimApp> createState() => _CimAppState();
}

class _CimAppState extends State<CimApp> {
  String? _who;

  @override
  void initState() {
    super.initState();
    api.addListener(_changed);
  }

  @override
  void dispose() {
    api.removeListener(_changed);
    super.dispose();
  }

  void _changed() {
    // Signing in or out closes whatever was open on top
    if (api.me?.id != _who) navigatorKey.currentState?.popUntil((r) => r.isFirst);
    _who = api.me?.id;
    setState(() {});
  }

  @override
  Widget build(BuildContext context) {
    final me = api.me;
    return MaterialApp(
      title: 'CIM India',
      navigatorKey: navigatorKey,
      debugShowCheckedModeBanner: false,
      theme: cimTheme(),
      home: api.starting
          ? const Scaffold(backgroundColor: navy, body: Center(child: CircularProgressIndicator(color: gold)))
          : me == null
              ? const LoginScreen()
              : me.mustVerify
                  ? const VerifyEmailScreen()
                  : me.role != 'student'
                      ? const StaffNotice()
                      : Shell(key: ValueKey(me.id)),
    );
  }
}

class Shell extends StatefulWidget {
  const Shell({super.key});
  @override
  State<Shell> createState() => _ShellState();
}

class _ShellState extends State<Shell> {
  int _tab = 0;

  @override
  Widget build(BuildContext context) {
    final pages = [
      HomeScreen(onBrowse: () => setState(() => _tab = 1)),
      const ExploreScreen(),
      const PracticeScreen(),
      const LibraryScreen(),
      const ProfileScreen(),
    ];
    return PopScope(
      canPop: _tab == 0,
      onPopInvokedWithResult: (didPop, _) {
        if (!didPop) setState(() => _tab = 0);
      },
      child: Scaffold(
        body: pages[_tab],
        bottomNavigationBar: NavigationBar(
          selectedIndex: _tab,
          backgroundColor: Colors.white,
          onDestinationSelected: (i) => setState(() => _tab = i),
          destinations: const [
            NavigationDestination(icon: Icon(Icons.home_outlined), selectedIcon: Icon(Icons.home), label: 'Home'),
            NavigationDestination(icon: Icon(Icons.explore_outlined), selectedIcon: Icon(Icons.explore), label: 'Courses'),
            NavigationDestination(icon: Icon(Icons.quiz_outlined), selectedIcon: Icon(Icons.quiz), label: 'Practice'),
            NavigationDestination(icon: Icon(Icons.school_outlined), selectedIcon: Icon(Icons.school), label: 'Library'),
            NavigationDestination(icon: Icon(Icons.person_outline), selectedIcon: Icon(Icons.person), label: 'Profile'),
          ],
        ),
      ),
    );
  }
}
