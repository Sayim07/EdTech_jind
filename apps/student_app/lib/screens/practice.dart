// Free chapter-wise practice.
import 'package:flutter/material.dart';

import '../core/api.dart';
import '../core/ui.dart';
import 'question.dart';

const subjects = ['management', 'finance', 'marketing', 'technology', 'health', 'law', 'languages', 'gastronomy'];

String title(String word) => word.isEmpty ? word : '${word[0].toUpperCase()}${word.substring(1)}';

class PracticeScreen extends StatefulWidget {
  const PracticeScreen({super.key});
  @override
  State<PracticeScreen> createState() => _PracticeScreenState();
}

class _PracticeScreenState extends State<PracticeScreen> {
  String _subject = subjects.first;

  Future<void> _setup(Json chapter) async {
    var difficulty = 'easy';
    var count = 10;
    final go = await showModalBottomSheet<bool>(
      context: context,
      builder: (context) => StatefulBuilder(
        builder: (context, update) => SafeArea(
          child: Padding(
            padding: const EdgeInsets.all(20),
            child: Column(mainAxisSize: MainAxisSize.min, crossAxisAlignment: CrossAxisAlignment.stretch, children: [
              Text('${chapter['name']}', style: const TextStyle(fontSize: 18, fontWeight: FontWeight.w800)),
              const SizedBox(height: 14),
              SegmentedButton<String>(
                segments: [for (final d in ['easy', 'medium', 'hard']) ButtonSegment(value: d, label: Text(title(d)))],
                selected: {difficulty},
                onSelectionChanged: (s) => update(() => difficulty = s.first),
              ),
              const SizedBox(height: 10),
              SegmentedButton<int>(
                segments: [for (final n in [5, 10, 20, 30]) ButtonSegment(value: n, label: Text('$n'))],
                selected: {count},
                onSelectionChanged: (s) => update(() => count = s.first),
              ),
              const SizedBox(height: 14),
              FilledButton(onPressed: () => Navigator.pop(context, true), child: const Text('Start practice')),
            ]),
          ),
        ),
      ),
    );
    if (go != true || !mounted) return;
    await attempt(context, () async {
      final questions = (await api.rpc('startExam', {'chapter': chapter['id'], 'difficulty': difficulty, 'questions': count}) as List).cast<Json>();
      if (!mounted) return;
      if (questions.isEmpty) return toast(context, 'There are no $difficulty questions in this chapter yet.');
      await open(context, PracticeRunScreen(chapter: chapter, difficulty: difficulty, questions: questions));
    });
  }

  @override
  Widget build(BuildContext context) => Scaffold(
        appBar: AppBar(title: const Text('Practice')),
        body: Column(children: [
          SizedBox(
            height: 56,
            child: ListView(
              scrollDirection: Axis.horizontal,
              padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
              children: [
                for (final s in subjects)
                  Padding(
                    padding: const EdgeInsets.only(right: 8),
                    child: ChoiceChip(label: Text(title(s)), selected: s == _subject, onSelected: (_) => setState(() => _subject = s)),
                  ),
              ],
            ),
          ),
          Expanded(
            child: Load(
              key: ValueKey(_subject),
              future: () => api.query('chapters', where: [['subject', '==', _subject]], orderBy: [['name', 'asc']]),
              builder: (context, chapters, reload) => PageList(children: [
                if (chapters.isEmpty) const Empty('No chapters in this subject yet.'),
                for (final c in chapters) Row2(title: '${c['name']}', onTap: () => _setup(c)),
              ]),
            ),
          ),
        ]),
      );
}

class PracticeRunScreen extends StatefulWidget {
  const PracticeRunScreen({super.key, required this.chapter, required this.difficulty, required this.questions});
  final Json chapter;
  final String difficulty;
  final List<Json> questions;
  @override
  State<PracticeRunScreen> createState() => _PracticeRunScreenState();
}

class _PracticeRunScreenState extends State<PracticeRunScreen> {
  final Map<String, dynamic> _answers = {};
  final _watch = Stopwatch()..start();
  Json? _result;
  bool _busy = false;

  Future<void> _submit() async {
    setState(() => _busy = true);
    await attempt(context, () async {
      final out = await api.rpc('completeExam', {
        // Unanswered questions are sent too, so they appear in the result
        'answers': {for (final q in widget.questions) q['id'] as String: _answers[q['id']] ?? ''},
        'chapter': widget.chapter['id'],
        'difficulty': widget.difficulty,
        'time': _watch.elapsed.inSeconds,
      }) as Json;
      if (mounted) setState(() => _result = out);
    });
    if (mounted) setState(() => _busy = false);
  }

  @override
  Widget build(BuildContext context) {
    final result = _result;
    return Scaffold(
      appBar: AppBar(title: Text('${widget.chapter['name']}')),
      body: PageList(
        key: ValueKey(result == null),
        children: [
          if (result != null) Heading('You got ${result['score']} of ${widget.questions.length}'),
          for (var i = 0; i < widget.questions.length; i++) _question(i, result),
          if (result == null)
            FilledButton(onPressed: _busy ? null : _submit, child: Text(_busy ? 'Checking…' : 'Finish'))
          else
            OutlinedButton(onPressed: () => Navigator.pop(context), child: const Text('Done')),
        ],
      ),
    );
  }

  Widget _question(int i, Json? result) {
    final q = widget.questions[i];
    final id = q['id'] as String;
    final checked = (result?['answers'] as Json?)?[id] as Json?;
    return Padding(
      padding: const EdgeInsets.only(bottom: 12),
      child: Card(
        child: Padding(
          padding: const EdgeInsets.all(14),
          child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
            Text(
              checked == null ? 'Question ${i + 1}' : 'Question ${i + 1} · ${checked['isCorrect'] == true ? 'Correct' : 'Wrong'}',
              style: TextStyle(fontWeight: FontWeight.w800, color: checked == null ? muted : checked['isCorrect'] == true ? success : brand),
            ),
            QuestionView(
              question: q,
              answer: _answers[id],
              correct: checked?['correctAnswer'],
              onChanged: result == null ? (v) => setState(() => _answers[id] = v) : null,
            ),
            if ((checked?['hint'] as String?)?.isNotEmpty == true) HtmlText(checked!['hint'] as String),
          ]),
        ),
      ),
    );
  }
}
