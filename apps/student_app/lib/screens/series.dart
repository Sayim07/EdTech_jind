// Test series: the list of tests, the camera check and past attempts.
import 'package:camera/camera.dart';
import 'package:flutter/material.dart';

import '../core/api.dart';
import '../core/ui.dart';
import 'explore.dart';
import 'home.dart';
import 'test_runner.dart';

/// A test placed inside a course.
class TestLink extends StatelessWidget {
  const TestLink({super.key, required this.courseId, required this.seriesId, required this.testId});
  final String courseId, seriesId, testId;
  @override
  Widget build(BuildContext context) => FutureBuilder<List<Json?>>(
        future: Future.wait([api.getDoc('testSeries/$seriesId'), api.getDoc('testSeries/$seriesId/tests/$testId')]),
        builder: (context, snap) {
          if (snap.hasError) return Empty('${snap.error}');
          if (!snap.hasData) return const LinearProgressIndicator();
          final series = snap.data![0], test = snap.data![1];
          if (series == null || test == null) return const Empty('This test is not available.');
          return Card(
            child: Padding(
              padding: const EdgeInsets.all(16),
              child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
                Text(test['title'] as String? ?? 'Test', style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 16)),
                Text(testSummary(test), style: const TextStyle(color: muted)),
                const SizedBox(height: 12),
                FilledButton(
                  onPressed: () => startFlow(context, series: {...series, 'id': seriesId}, test: {...test, 'id': testId}, courseId: courseId),
                  child: const Text('Start or resume'),
                ),
              ]),
            ),
          );
        },
      );
}

String testSummary(Json test) =>
    '${test['questionCount'] ?? 0} questions · ${test['durationMin']} min · +${test['marksCorrect']} / −${test['marksWrong']}';

/// Camera check when the series is proctored, then the test itself.
Future<void> startFlow(BuildContext context, {required Json series, required Json test, String? courseId}) async {
  String? selfie, idPhoto;
  final done = await api.query('testAttempts', where: [['userId', '==', api.me!.id], ['testId', '==', test['id'] as String]]);
  if (!context.mounted) return;
  // An unfinished attempt resumes without a new camera check
  if (series['proctored'] == true && !done.any((a) => a['status'] == 'in_progress')) {
    final shots = await open<({String selfie, String? id})>(context, CameraCheckScreen(testId: test['id'] as String, requireId: test['requireId'] == true));
    if (shots == null || !context.mounted) return;
    selfie = shots.selfie;
    idPhoto = shots.id;
  }
  await attempt(context, () async {
    final session = await api.rpc('startTest', {
      'seriesId': series['id'],
      'testId': test['id'],
      'courseId': ?courseId,
      'selfiePath': ?selfie,
      'idPath': ?idPhoto,
    }) as Json;
    if (context.mounted) await open(context, TestRunnerScreen(session));
  });
}

class SeriesScreen extends StatelessWidget {
  const SeriesScreen(this.seriesId, {super.key});
  final String seriesId;

  Future<({Json series, List<Json> tests, bool joined, List<Json> attempts})> _load() async {
    final uid = api.me!.id;
    final results = await Future.wait<dynamic>([
      api.getDoc('testSeries/$seriesId'),
      api.query('testSeries/$seriesId/tests'),
      api.getDoc('seriesAccess/${uid}_$seriesId'),
      api.query('testAttempts', where: [['userId', '==', uid], ['seriesId', '==', seriesId]]),
    ]);
    if (results[0] == null) throw ApiError('This test series is not available.');
    final grant = results[2] as Json?;
    return (
      series: {...results[0] as Json, 'id': seriesId},
      tests: (results[1] as List<Json>)..sort((a, b) => ((a['order'] as num?) ?? 0).compareTo((b['order'] as num?) ?? 0)),
      joined: grant != null && stillOpen(grant),
      attempts: (results[3] as List<Json>)..sort((a, b) => ((b['startedAt'] as num?) ?? 0).compareTo((a['startedAt'] as num?) ?? 0)),
    );
  }

  @override
  Widget build(BuildContext context) => Scaffold(
        appBar: AppBar(title: const Text('Test series')),
        body: Load(
          future: _load,
          builder: (context, data, reload) => PageList(children: [
            Text(data.series['title'] as String? ?? '', style: const TextStyle(fontSize: 22, fontWeight: FontWeight.w800, color: navy)),
            Text(data.series['description'] as String? ?? ''),
            const SizedBox(height: 8),
            if (data.series['proctored'] == true)
              const Text('These tests are proctored: the camera takes still photos until you submit.', style: TextStyle(color: muted)),
            const SizedBox(height: 12),
            if (!data.joined) JoinButton(kind: 'series', item: data.series, onJoined: reload),
            const Heading('Tests'),
            for (final test in data.tests) _test(context, data, test, reload),
          ]),
        ),
      );

  Widget _test(BuildContext context, ({Json series, List<Json> tests, bool joined, List<Json> attempts}) data, Json test, Future<void> Function() reload) {
    final mine = data.attempts.where((a) => a['testId'] == test['id']).toList();
    final running = mine.any((a) => a['status'] == 'in_progress');
    final canStart = (data.joined || test['isFreePreview'] == true) && (running || mine.length < ((test['attemptsAllowed'] as num?) ?? 1));
    final opens = (test['availableFrom'] as num?) ?? 0;
    return Padding(
      padding: const EdgeInsets.only(bottom: 10),
      child: Card(
        child: Padding(
          padding: const EdgeInsets.all(14),
          child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
            Text(test['title'] as String? ?? '', style: const TextStyle(fontWeight: FontWeight.w800)),
            Text(testSummary(test), style: const TextStyle(color: muted)),
            if (opens > DateTime.now().millisecondsSinceEpoch) Text('Opens ${date(opens, time: true)}', style: const TextStyle(color: muted)),
            for (final a in mine.where((a) => a['status'] != 'in_progress'))
              TextButton(
                onPressed: () => open(context, ReportScreen.of(a['id'] as String)),
                child: Text('Result: ${a['score']} / ${a['maxScore']} · ${date(a['submittedAt'])}'),
              ),
            if (canStart)
              FilledButton(
                onPressed: () async {
                  await startFlow(context, series: data.series, test: test);
                  await reload();
                },
                child: Text(running ? 'Resume' : mine.isEmpty ? 'Start' : 'Try again'),
              )
            else if (!data.joined && test['isFreePreview'] != true)
              const Text('Join the series to take this test.', style: TextStyle(color: muted)),
          ]),
        ),
      ),
    );
  }
}

/// Selfie (and ID card) before a proctored test.
class CameraCheckScreen extends StatefulWidget {
  const CameraCheckScreen({super.key, required this.testId, required this.requireId});
  final String testId;
  final bool requireId;
  @override
  State<CameraCheckScreen> createState() => _CameraCheckScreenState();
}

class _CameraCheckScreenState extends State<CameraCheckScreen> {
  CameraController? _camera;
  String? _error, _selfie;
  bool _agreed = false, _busy = false, _finished = false;

  Future<void> _start() async {
    try {
      final cameras = await availableCameras();
      final front = cameras.where((c) => c.lensDirection == CameraLensDirection.front).firstOrNull ?? cameras.first;
      final camera = CameraController(front, ResolutionPreset.medium, enableAudio: false);
      await camera.initialize();
      if (!mounted) return await camera.dispose();
      setState(() => _camera = camera);
    } catch (_) {
      if (mounted) setState(() => _error = 'The camera could not be opened. Allow camera access in your phone settings.');
    }
  }

  @override
  void dispose() {
    _camera?.dispose();
    super.dispose();
  }

  Future<void> _capture() async {
    setState(() => _busy = true);
    await attempt(context, () async {
      final bytes = await (await _camera!.takePicture()).readAsBytes();
      if (bytes.length > 512 * 1024) throw ApiError('The photo is too large. Try again.');
      final kind = _selfie == null ? 'selfie' : 'id';
      final path = 'proctoring/${api.me!.id}/pre-${widget.testId}/$kind-${DateTime.now().millisecondsSinceEpoch}.jpg';
      await api.upload(path, bytes, 'image/jpeg');
      if (!mounted) return;
      if (_selfie == null && widget.requireId) {
        setState(() => _selfie = path);
      } else {
        // Release the camera before the test opens it: a late dispose would switch the test's camera off
        final camera = _camera!;
        setState(() {
          _camera = null;
          _finished = true;
        });
        await camera.dispose();
        if (mounted) Navigator.of(context).pop((selfie: _selfie ?? path, id: _selfie == null ? null : path));
      }
    });
    if (mounted) setState(() => _busy = false);
  }

  @override
  Widget build(BuildContext context) => Scaffold(
        appBar: AppBar(title: const Text('Camera check')),
        body: ListView(padding: const EdgeInsets.all(16), children: [
          if (_finished)
            const Center(child: CircularProgressIndicator())
          else if (_camera == null) ...[
            const Text('Before this test starts:'),
            const SizedBox(height: 8),
            const Text('• The camera takes a selfie and, during the test, still photos. No video or sound is recorded.\n'
                '• Leaving the app is recorded. Too many times and the test is submitted automatically.\n'
                '• Photos are seen only by reviewing staff and deleted after 14 days.'),
            CheckboxListTile(
              value: _agreed,
              contentPadding: EdgeInsets.zero,
              controlAffinity: ListTileControlAffinity.leading,
              title: const Text('I agree to be monitored during this test.'),
              onChanged: (v) => setState(() => _agreed = v ?? false),
            ),
            FilledButton(onPressed: _agreed ? _start : null, child: const Text('Turn on camera')),
            if (_error != null) Text(_error!, style: const TextStyle(color: brand)),
          ] else ...[
            Text(_selfie == null ? 'Look at the camera and take your selfie.' : 'Now hold your ID card up to the camera.'),
            const SizedBox(height: 12),
            Center(child: SizedBox(height: MediaQuery.sizeOf(context).height * 0.55, child: CameraPreview(_camera!))),
            const SizedBox(height: 12),
            FilledButton(onPressed: _busy ? null : _capture, child: Text(_busy ? 'Saving…' : 'Take photo')),
          ],
        ]),
      );
}
