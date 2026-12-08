// The catalogue: courses, test series and bundles.
import 'package:flutter/material.dart';

import '../core/api.dart';
import '../core/ui.dart';
import 'home.dart';
import 'lesson.dart';
import 'series.dart';

Future<List<Json>> published(String collection) async {
  final list = await api.query(collection, where: [['status', '==', 'published']]);
  list.sort((a, b) => ((b['createdAt'] as num?) ?? 0).compareTo((a['createdAt'] as num?) ?? 0));
  return list;
}

/// What it costs today, counting an early price.
num priceOf(Json item) {
  final early = item['earlyPrice'] != null && ((item['earlyUntil'] as num?) ?? 0) > DateTime.now().millisecondsSinceEpoch;
  return (early ? item['earlyPrice'] : item['price']) as num? ?? 0;
}

class ExploreScreen extends StatefulWidget {
  const ExploreScreen({super.key});
  @override
  State<ExploreScreen> createState() => _ExploreScreenState();
}

class _ExploreScreenState extends State<ExploreScreen> {
  String _search = '';

  bool _matches(Json item) => '${item['title']} ${item['category']}'.toLowerCase().contains(_search.toLowerCase());

  Widget _list(String collection, String kind) => Load(
        future: () => published(collection),
        builder: (context, items, reload) {
          final shown = items.where(_matches).toList();
          return PageList(children: [
            if (shown.isEmpty) const Empty('Nothing here yet.'),
            for (final item in shown)
              Padding(
                padding: const EdgeInsets.only(bottom: 12),
                child: Card(
                  clipBehavior: Clip.antiAlias,
                  child: InkWell(
                    onTap: () => open(
                      context,
                      switch (kind) {
                        'course' => CourseScreen(item['id'] as String),
                        'series' => SeriesScreen(item['id'] as String),
                        _ => BundleScreen(item),
                      },
                    ),
                    child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
                      if (kind == 'course') Cover(item['coverUrl'] as String?),
                      Padding(
                        padding: const EdgeInsets.all(14),
                        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                          Text(item['title'] as String? ?? '', style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w800, color: navy)),
                          if ((item['subtitle'] as String?)?.isNotEmpty == true) Text(item['subtitle'] as String, style: const TextStyle(color: muted)),
                          const SizedBox(height: 8),
                          Row(children: [
                            Text(money(priceOf(item)), style: const TextStyle(fontWeight: FontWeight.w800, color: primary)),
                            const SizedBox(width: 8),
                            Expanded(child: Text('${item['category'] ?? ''}', style: const TextStyle(color: muted), overflow: TextOverflow.ellipsis)),
                          ]),
                        ]),
                      ),
                    ]),
                  ),
                ),
              ),
          ]);
        },
      );

  @override
  Widget build(BuildContext context) => DefaultTabController(
        length: 3,
        child: Scaffold(
          appBar: AppBar(
            title: TextField(
              onChanged: (v) => setState(() => _search = v),
              textInputAction: TextInputAction.search,
              decoration: const InputDecoration(hintText: 'Search courses and tests', prefixIcon: Icon(Icons.search), isDense: true),
            ),
            bottom: const TabBar(tabs: [Tab(text: 'Courses'), Tab(text: 'Test series'), Tab(text: 'Bundles')]),
          ),
          body: TabBarView(children: [_list('courses', 'course'), _list('testSeries', 'series'), _list('bundles', 'bundle')]),
        ),
      );
}

/// Joining: free items are added here; paid ones are bought on the website.
class JoinButton extends StatelessWidget {
  const JoinButton({super.key, required this.kind, required this.item, required this.onJoined});
  final String kind;
  final Json item;
  final Future<void> Function() onJoined;

  @override
  Widget build(BuildContext context) {
    final price = priceOf(item);
    if (price == 0) {
      return FilledButton(
        onPressed: () => attempt(context, () async {
          await api.rpc('createOrder', {'kind': kind, 'refId': item['id']});
          await onJoined();
          if (context.mounted) toast(context, 'Added to your library.');
        }),
        child: const Text('Join free'),
      );
    }
    return Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
      FilledButton(
        onPressed: () => openLink(context, '$siteUrl/student/checkout/$kind/${item['id']}'),
        child: Text('Buy on the website · ${money(price)}'),
      ),
      TextButton(onPressed: onJoined, child: const Text('I have paid, refresh')),
    ]);
  }
}

class CourseScreen extends StatelessWidget {
  const CourseScreen(this.courseId, {super.key});
  final String courseId;

  Future<({Json course, List<Json> sections, List<Json> lessons, Json? grant, Json? progress})> _load() async {
    final uid = api.me!.id;
    final results = await Future.wait<dynamic>([
      api.getDoc('courses/$courseId'),
      api.query('courses/$courseId/sections'),
      api.query('courses/$courseId/lessons'),
      api.getDoc('enrollments/${uid}_$courseId'),
      api.getDoc('progress/${uid}_$courseId'),
    ]);
    if (results[0] == null) throw ApiError('This course is not available.');
    int byOrder(Json a, Json b) => ((a['order'] as num?) ?? 0).compareTo((b['order'] as num?) ?? 0);
    final grant = results[3] as Json?;
    return (
      course: {...results[0] as Json, 'id': courseId},
      sections: (results[1] as List<Json>)..sort(byOrder),
      lessons: (results[2] as List<Json>)..sort(byOrder),
      grant: grant != null && stillOpen(grant) ? grant : null,
      progress: results[4] as Json?,
    );
  }

  @override
  Widget build(BuildContext context) => Scaffold(
        appBar: AppBar(title: const Text('Course')),
        body: Load(
          future: _load,
          builder: (context, data, reload) {
            final course = data.course;
            final joined = data.grant != null;
            final done = (data.progress?['completed'] as Json?) ?? {};
            // The order a student walks through them
            final ordered = [for (final s in data.sections) ...data.lessons.where((l) => l['sectionId'] == s['id'])];
            final finished = ordered.where((l) => done[l['id']] == true).length;

            Future<void> openLesson(Json lesson) async {
              await open(context, LessonScreen(course: course, lessons: ordered, start: ordered.indexOf(lesson), joined: joined));
              await reload();
            }

            return PageList(children: [
              ClipRRect(borderRadius: BorderRadius.circular(14), child: Cover(course['coverUrl'] as String?)),
              const SizedBox(height: 12),
              Text(course['title'] as String? ?? '', style: const TextStyle(fontSize: 22, fontWeight: FontWeight.w800, color: navy)),
              Text('${course['instructor'] ?? ''} · ${course['level'] ?? ''}', style: const TextStyle(color: muted)),
              const SizedBox(height: 10),
              Text(course['description'] as String? ?? ''),
              const SizedBox(height: 14),
              if (joined) ...[
                LinearProgressIndicator(value: ordered.isEmpty ? 0 : finished / ordered.length, minHeight: 8, borderRadius: BorderRadius.circular(8)),
                const SizedBox(height: 4),
                Text('$finished of ${ordered.length} lessons done', style: const TextStyle(color: muted)),
              ] else
                JoinButton(kind: 'course', item: course, onJoined: reload),
              for (final section in data.sections) ...[
                Heading(section['title'] as String? ?? ''),
                for (final lesson in ordered.where((l) => l['sectionId'] == section['id']))
                  Row2(
                    leading: Icon(
                      done[lesson['id']] == true ? Icons.check_circle : lessonIcon(lesson['type'] as String?),
                      color: done[lesson['id']] == true ? success : primary,
                    ),
                    title: lesson['title'] as String? ?? '',
                    subtitle: [lessonLabel(lesson['type'] as String?), if (lesson['durationMin'] != null) '${lesson['durationMin']} min', if (!joined && lesson['isFreePreview'] == true) 'Free preview'].join(' · '),
                    trailing: joined || lesson['isFreePreview'] == true ? null : const Icon(Icons.lock_outline),
                    onTap: joined || lesson['isFreePreview'] == true ? () => openLesson(lesson) : () => toast(context, 'Join the course to open this lesson.'),
                  ),
              ],
            ]);
          },
        ),
      );
}

class BundleScreen extends StatelessWidget {
  const BundleScreen(this.bundle, {super.key});
  final Json bundle;

  @override
  Widget build(BuildContext context) {
    final items = ((bundle['items'] as List?) ?? []).cast<Json>();
    return Scaffold(
      appBar: AppBar(title: const Text('Bundle')),
      body: PageList(children: [
        Text(bundle['title'] as String? ?? '', style: const TextStyle(fontSize: 22, fontWeight: FontWeight.w800, color: navy)),
        Text(bundle['description'] as String? ?? ''),
        const Heading('What is inside'),
        for (final i in items)
          Row2(
            title: i['title'] as String? ?? '',
            subtitle: i['kind'] == 'series' ? 'Test series' : 'Course',
            onTap: () => open(context, i['kind'] == 'series' ? SeriesScreen(i['refId'] as String) : CourseScreen(i['refId'] as String)),
          ),
        const SizedBox(height: 12),
        JoinButton(
          kind: 'bundle',
          item: bundle,
          onJoined: () async => toast(context, 'Check My library for what is inside.'),
        ),
      ]),
    );
  }
}
