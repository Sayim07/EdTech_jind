// Home (what to do next) and My library.
import 'package:flutter/material.dart';

import '../core/api.dart';
import '../core/ui.dart';
import 'chat.dart';
import 'explore.dart';
import 'progress.dart';
import 'series.dart';

bool stillOpen(Json grant) => grant['expiresAt'] == null || (grant['expiresAt'] as num) > DateTime.now().millisecondsSinceEpoch;

Future<List<Json>> mine(String collection) async => (await api.query(collection, where: [['userId', '==', api.me!.id]])).where(stillOpen).toList();

class HomeScreen extends StatelessWidget {
  const HomeScreen({super.key, required this.onBrowse});
  final VoidCallback onBrowse;

  Future<({Json feed, List<Json> classes, List<Json> courses})> _load() async {
    final results = await Future.wait<dynamic>([api.rpc('feed'), api.rpc('schedule'), mine('enrollments')]);
    final now = DateTime.now().millisecondsSinceEpoch;
    return (
      feed: results[0] as Json,
      classes: ((results[1] as Json)['classes'] as List).cast<Json>().where((c) => (c['startsAt'] as num) > now - 2 * 3600 * 1000).take(5).toList(),
      courses: results[2] as List<Json>,
    );
  }

  @override
  Widget build(BuildContext context) {
    final first = api.me!.name.split(' ').first;
    return Scaffold(
      appBar: AppBar(
        title: Text(first.isEmpty ? 'CIM India' : 'Hello, $first'),
        actions: [
          IconButton(tooltip: 'Chat', icon: const Icon(Icons.chat_bubble_outline), onPressed: () => open(context, const ChatRoomsScreen())),
          IconButton(tooltip: 'My progress', icon: const Icon(Icons.insights_outlined), onPressed: () => open(context, const ProgressScreen())),
        ],
      ),
      body: Load(
        future: _load,
        builder: (context, data, reload) {
          final announcements = (data.feed['announcements'] as List).cast<Json>().take(5);
          final notices = (data.feed['notices'] as List).cast<Json>().take(5);
          final unread = (data.feed['unreadChat'] as num?) ?? 0;
          return PageList(children: [
            if (unread > 0)
              Row2(
                leading: const Icon(Icons.mark_chat_unread_outlined, color: brand),
                title: '$unread unread ${unread == 1 ? 'message' : 'messages'}',
                onTap: () => open(context, const ChatRoomsScreen()),
              ),
            const Heading('Continue learning'),
            if (data.courses.isEmpty)
              Card(child: Empty('You have not joined a course yet.', action: FilledButton(onPressed: onBrowse, child: const Text('Browse courses'))))
            else
              for (final c in data.courses.take(4))
                Row2(
                  leading: const Icon(Icons.play_circle_outline, color: primary),
                  title: c['courseTitle'] as String? ?? 'Course',
                  onTap: () => open(context, CourseScreen(c['courseId'] as String)),
                ),
            if (data.classes.isNotEmpty) const Heading('Live classes'),
            for (final c in data.classes)
              Row2(
                leading: const Icon(Icons.videocam_outlined, color: primary),
                title: c['title'] as String? ?? 'Class',
                subtitle: date(c['startsAt'], time: true),
                trailing: (c['joinUrl'] as String?)?.isNotEmpty == true
                    ? TextButton(onPressed: () => openLink(context, c['joinUrl'] as String), child: const Text('Join'))
                    : null,
              ),
            if (announcements.isNotEmpty) const Heading('Announcements'),
            for (final a in announcements)
              Row2(title: a['title'] as String? ?? '', subtitle: [a['body'] ?? a['message'] ?? '', date(a['createdAt'])].where((x) => '$x'.isNotEmpty).join('\n')),
            if (notices.isNotEmpty) const Heading('Notifications'),
            for (final n in notices) Row2(title: n['title'] as String? ?? '', subtitle: '${n['body'] ?? ''}\n${date(n['at'])}'.trim()),
          ]);
        },
      ),
    );
  }
}

class LibraryScreen extends StatelessWidget {
  const LibraryScreen({super.key});

  @override
  Widget build(BuildContext context) => Scaffold(
        appBar: AppBar(title: const Text('My library')),
        body: Load(
          future: () => Future.wait([mine('enrollments'), mine('seriesAccess')]),
          builder: (context, data, reload) => PageList(children: [
            if (data[0].isEmpty && data[1].isEmpty) const Empty('Courses and test series you join or buy appear here.'),
            if (data[0].isNotEmpty) const Heading('Courses'),
            for (final c in data[0])
              Row2(
                leading: const Icon(Icons.menu_book_outlined, color: primary),
                title: c['courseTitle'] as String? ?? 'Course',
                subtitle: c['expiresAt'] == null ? null : 'Access until ${date(c['expiresAt'])}',
                onTap: () => open(context, CourseScreen(c['courseId'] as String)),
              ),
            if (data[1].isNotEmpty) const Heading('Test series'),
            for (final s in data[1])
              Row2(
                leading: const Icon(Icons.fact_check_outlined, color: primary),
                title: s['seriesTitle'] as String? ?? 'Test series',
                onTap: () => open(context, SeriesScreen(s['seriesId'] as String)),
              ),
          ]),
        ),
      );
}
