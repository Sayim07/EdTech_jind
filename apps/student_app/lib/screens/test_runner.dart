// Taking a timed test, and the report afterwards.
import 'dart:async';

import 'package:camera/camera.dart';
import 'package:flutter/material.dart';

import '../core/api.dart';
import '../core/ui.dart';
import 'question.dart';

class TestRunnerScreen extends StatefulWidget {
  const TestRunnerScreen(this.session, {super.key});
  final Json session;
  @override
  State<TestRunnerScreen> createState() => _TestRunnerScreenState();
}

class _TestRunnerScreenState extends State<TestRunnerScreen> with WidgetsBindingObserver {
  late final List<Json> _questions = (widget.session['questions'] as List).cast<Json>();
  late final Map<String, dynamic> _answers = {...(widget.session['answers'] as Json? ?? {})};
  late final Map<String, int> _timings = {
    for (final e in (widget.session['timings'] as Json? ?? {}).entries) e.key: (e.value as num).toInt(),
  };
  /// Server time minus phone time, so a wrong phone clock cannot add minutes.
  late final int _skew = (widget.session['serverNow'] as num).toInt() - DateTime.now().millisecondsSinceEpoch;
  late final int _deadline = (widget.session['deadlineAt'] as num).toInt();
  Timer? _tick;
  CameraController? _camera;
  int _index = 0, _seconds = 0;
  bool _dirty = false, _closing = false, _left = false;

  bool get _proctored => widget.session['proctored'] == true;
  Json get _credentials => {'attemptId': widget.session['attemptId'], 'sessionToken': widget.session['sessionToken']};
  int get _remaining => ((_deadline - (DateTime.now().millisecondsSinceEpoch + _skew)) / 1000).ceil();

  @override
  void initState() {
    super.initState();
    _skew;
    WidgetsBinding.instance.addObserver(this);
    _tick = Timer.periodic(const Duration(seconds: 1), (_) => _second());
    if (_proctored) _openCamera();
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    _tick?.cancel();
    _camera?.dispose();
    super.dispose();
  }

  void _second() {
    _seconds++;
    final id = _questions[_index]['id'] as String;
    _timings[id] = (_timings[id] ?? 0) + 1;
    if (_remaining <= 0) {
      _submit();
      return;
    }
    if (_dirty && _seconds % 10 == 0) _save();
    // One photo soon after the start, then every six minutes
    if (_proctored && (_seconds == 20 || _seconds % 360 == 0)) _snapshot();
    if (mounted) setState(() {});
  }

  Future<void> _openCamera() async {
    try {
      final cameras = await availableCameras();
      final front = cameras.where((c) => c.lensDirection == CameraLensDirection.front).firstOrNull ?? cameras.first;
      final camera = CameraController(front, ResolutionPreset.medium, enableAudio: false);
      await camera.initialize();
      if (!mounted) return await camera.dispose();
      setState(() => _camera = camera);
    } catch (_) {
      _violation('camera-off');
    }
  }

  Future<void> _snapshot() async {
    final camera = _camera;
    if (camera == null || !camera.value.isInitialized || camera.value.isTakingPicture) return;
    try {
      final bytes = await (await camera.takePicture()).readAsBytes();
      if (bytes.length > 512 * 1024) return;
      final path = 'proctoring/${api.me!.id}/${widget.session['attemptId']}/snap-${DateTime.now().millisecondsSinceEpoch}.jpg';
      await api.upload(path, bytes, 'image/jpeg');
      await api.rpc('registerSnapshot', {..._credentials, 'path': path});
    } catch (_) {
      // A missed photo must not interrupt the test
    }
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (state == AppLifecycleState.paused) {
      _left = true;
      _save();
      _camera?.dispose();
      _camera = null;
    } else if (state == AppLifecycleState.resumed && _left) {
      _left = false;
      _violation('app-left');
      if (_proctored) _openCamera();
    }
  }

  Future<void> _violation(String type) async {
    if (_closing) return;
    try {
      final out = await api.rpc('logViolation', {..._credentials, 'type': type}) as Json;
      if (!mounted) return;
      if (out['autoSubmitted'] == true) return _finished(out['report'] as Json?);
      if (_proctored) {
        await showDialog<void>(
          context: context,
          builder: (context) => AlertDialog(
            title: const Text('Stay in the test'),
            content: Text('This was recorded (${out['count']} of ${out['max']}). At the limit the test is submitted automatically.'),
            actions: [TextButton(onPressed: () => Navigator.pop(context), child: const Text('Continue'))],
          ),
        );
      }
    } catch (e) {
      _failed(e);
    }
  }

  void _failed(Object e) {
    if (!mounted) return;
    if (e is ApiError && e.message == 'session-replaced') {
      _closing = true;
      toast(context, 'This test was opened on another device.');
      Navigator.of(context).pop();
    } else {
      toast(context, e);
    }
  }

  Future<void> _save() async {
    if (_closing) return;
    _dirty = false;
    try {
      final out = await api.rpc('saveAnswers', {..._credentials, 'answers': _answers, 'timings': _timings}) as Json;
      if (out['closed'] == true) await _submit();
    } catch (e) {
      _dirty = true;
      if (e is ApiError && e.message == 'session-replaced') _failed(e);
    }
  }

  Future<void> _submit() async {
    if (_closing) return;
    _closing = true;
    try {
      final report = await api.rpc('submitTest', {..._credentials, 'answers': _answers, 'timings': _timings}) as Json;
      _finished(report);
    } catch (e) {
      _closing = false;
      _failed(e);
    }
  }

  void _finished(Json? report) {
    if (!mounted) return;
    _closing = true;
    _tick?.cancel();
    // Close any open dialog or sheet first
    Navigator.of(context).popUntil((r) => r.settings == ModalRoute.of(context)?.settings);
    Navigator.of(context).pushReplacement(MaterialPageRoute<void>(
      builder: (_) => report == null ? ReportScreen.of(widget.session['attemptId'] as String) : ReportScreen(Future.value(report)),
    ));
  }

  Future<void> _confirm() async {
    final left = _questions.where((q) => !answered(_answers[q['id']])).length;
    final yes = await showDialog<bool>(
      context: context,
      builder: (context) => AlertDialog(
        title: const Text('Submit the test?'),
        content: Text(left == 0 ? 'You answered every question.' : '$left of ${_questions.length} questions are not answered.'),
        actions: [
          TextButton(onPressed: () => Navigator.pop(context, false), child: const Text('Go back')),
          FilledButton(onPressed: () => Navigator.pop(context, true), child: const Text('Submit')),
        ],
      ),
    );
    if (yes == true) await _submit();
  }

  void _palette() {
    showModalBottomSheet<void>(
      context: context,
      builder: (context) => SafeArea(
        child: GridView.count(
          crossAxisCount: 6,
          shrinkWrap: true,
          padding: const EdgeInsets.all(16),
          mainAxisSpacing: 8,
          crossAxisSpacing: 8,
          children: [
            for (var i = 0; i < _questions.length; i++)
              FilledButton.tonal(
                style: FilledButton.styleFrom(
                  padding: EdgeInsets.zero,
                  minimumSize: Size.zero,
                  backgroundColor: answered(_answers[_questions[i]['id']]) ? success : line,
                  foregroundColor: answered(_answers[_questions[i]['id']]) ? Colors.white : navy,
                ),
                onPressed: () {
                  Navigator.pop(context);
                  setState(() => _index = i);
                },
                child: Text('${i + 1}'),
              ),
          ],
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final q = _questions[_index];
    final id = q['id'] as String;
    final left = _remaining.clamp(0, 86400);
    final clock = '${(left ~/ 60).toString().padLeft(2, '0')}:${(left % 60).toString().padLeft(2, '0')}';
    return PopScope(
      canPop: false,
      onPopInvokedWithResult: (didPop, _) {
        if (!didPop) toast(context, 'Submit the test to leave it.');
      },
      child: Scaffold(
        appBar: AppBar(
          automaticallyImplyLeading: false,
          title: Text(clock, style: TextStyle(fontWeight: FontWeight.w800, color: left < 60 ? brand : navy)),
          actions: [
            IconButton(tooltip: 'All questions', icon: const Icon(Icons.grid_view_rounded), onPressed: _palette),
            TextButton(onPressed: _confirm, child: const Text('Submit')),
          ],
        ),
        body: Stack(children: [
          ListView(key: ValueKey(id), padding: const EdgeInsets.all(16), children: [
            Text('Question ${_index + 1} of ${_questions.length}', style: const TextStyle(color: muted)),
            const SizedBox(height: 8),
            QuestionView(
              question: q,
              answer: _answers[id],
              onChanged: (value) => setState(() {
                if (answered(value)) {
                  _answers[id] = value;
                } else {
                  _answers.remove(id);
                }
                _dirty = true;
              }),
            ),
          ]),
          if (_camera != null)
            Positioned(
              right: 12,
              bottom: 12,
              width: 72,
              child: IgnorePointer(child: ClipRRect(borderRadius: BorderRadius.circular(8), child: CameraPreview(_camera!))),
            ),
        ]),
        bottomNavigationBar: SafeArea(
          child: Padding(
            padding: const EdgeInsets.all(12),
            child: Row(children: [
              Expanded(child: OutlinedButton(onPressed: _index > 0 ? () => setState(() => _index--) : null, child: const Text('Previous'))),
              const SizedBox(width: 10),
              Expanded(
                child: FilledButton(
                  onPressed: _index < _questions.length - 1 ? () => setState(() => _index++) : _confirm,
                  child: Text(_index < _questions.length - 1 ? 'Next' : 'Submit'),
                ),
              ),
            ]),
          ),
        ),
      ),
    );
  }
}

class ReportScreen extends StatelessWidget {
  const ReportScreen(this.report, {super.key});
  ReportScreen.of(String attemptId, {super.key}) : report = api.rpc('testReport', {'attemptId': attemptId}).then((r) => r as Json);
  final Future<Json> report;

  Widget _stat(String label, Object value) => Expanded(
        child: Card(
          child: Padding(
            padding: const EdgeInsets.symmetric(vertical: 14),
            child: Column(children: [
              Text('$value', style: const TextStyle(fontSize: 20, fontWeight: FontWeight.w800, color: navy)),
              Text(label, style: const TextStyle(color: muted, fontSize: 12)),
            ]),
          ),
        ),
      );

  @override
  Widget build(BuildContext context) => Scaffold(
        appBar: AppBar(title: const Text('Result')),
        body: FutureBuilder<Json>(
          future: report,
          builder: (context, snap) {
            if (snap.hasError) return Empty('${snap.error}');
            if (!snap.hasData) return const Center(child: CircularProgressIndicator());
            final data = snap.data!;
            final a = data['attempt'] as Json;
            final results = ((a['results'] as List?) ?? []).cast<Json>();
            final chapters = (data['chapters'] as List).cast<Json>();
            return PageList(children: [
              Text(a['testTitle'] as String? ?? '', style: const TextStyle(fontSize: 20, fontWeight: FontWeight.w800, color: navy)),
              const SizedBox(height: 12),
              Row(children: [_stat('Score', '${a['score']} / ${a['maxScore']}'), const SizedBox(width: 8), _stat('Rank', '${data['rank']} of ${data['totalStudents']}')]),
              const SizedBox(height: 8),
              Row(children: [
                _stat('Correct', a['correct'] ?? 0),
                const SizedBox(width: 8),
                _stat('Wrong', a['wrong'] ?? 0),
                const SizedBox(width: 8),
                _stat('Skipped', a['skipped'] ?? 0),
              ]),
              const SizedBox(height: 8),
              Row(children: [_stat('Average', data['average'] ?? 0), const SizedBox(width: 8), _stat('Top score', data['topper'] ?? 0)]),
              const Heading('By chapter'),
              for (final c in chapters) Row2(title: c['name'] as String? ?? '', subtitle: '${c['correct']} of ${c['total']} correct · ${c['marks']} marks'),
              const Heading('Answers'),
              for (var i = 0; i < results.length; i++)
                Padding(
                  padding: const EdgeInsets.only(bottom: 10),
                  child: Card(
                    child: Padding(
                      padding: const EdgeInsets.all(14),
                      child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
                        Text(
                          'Question ${i + 1} · ${results[i]['skipped'] == true ? 'Skipped' : results[i]['isCorrect'] == true ? 'Correct' : 'Wrong'}',
                          style: TextStyle(
                            fontWeight: FontWeight.w800,
                            color: results[i]['skipped'] == true ? muted : results[i]['isCorrect'] == true ? success : brand,
                          ),
                        ),
                        QuestionView(question: results[i], answer: results[i]['answer'], correct: results[i]['correctAnswer']),
                        for (final text in [results[i]['hint'], results[i]['solution']])
                          if (text is String && text.isNotEmpty) Padding(padding: const EdgeInsets.only(top: 8), child: HtmlText(text)),
                      ]),
                    ),
                  ),
                ),
            ]);
          },
        ),
      );
}
