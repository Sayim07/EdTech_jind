// A question of any kind, for tests, practice and reports.
import 'package:flutter/material.dart';
import 'package:flutter_widget_from_html_core/flutter_widget_from_html_core.dart';

import '../core/api.dart';
import '../core/ui.dart';

bool answered(Object? value) =>
    value != null && value != '' && !(value is List && value.isEmpty) && !(value is Map && value.isEmpty);

class HtmlText extends StatelessWidget {
  const HtmlText(this.html, {super.key});
  final String html;
  @override
  Widget build(BuildContext context) => HtmlWidget(html, textStyle: const TextStyle(fontSize: 15, height: 1.4));
}

/// `correct` is given only when showing results; the question is then read only.
class QuestionView extends StatelessWidget {
  const QuestionView({super.key, required this.question, this.answer, this.onChanged, this.correct});
  final Json question;
  final Object? answer;
  final void Function(Object? value)? onChanged;
  final Object? correct;

  static Set<String> _ids(Object? value) => {
        if (value is List) ...value.map((v) => '${v is Map ? v['id'] : v}') else if (value != null) '${value is Map ? value['id'] : value}',
      };

  @override
  Widget build(BuildContext context) {
    final type = question['type'] as String? ?? 'MCQ';
    final options = ((question['options'] as List?) ?? []).cast<Json>();
    final chosen = _ids(answer);
    final right = _ids(correct);
    return Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
      HtmlText(question['question'] as String? ?? ''),
      const SizedBox(height: 12),
      if (type == 'MCQ' || type == 'MSQ')
        for (final option in options) _option(type, '${option['id']}', '${option['value']}', chosen, right)
      else if (type == 'Table')
        _table()
      else if (onChanged != null)
        TextFormField(
          initialValue: answer?.toString() ?? '',
          keyboardType: type == 'Numerical' ? const TextInputType.numberWithOptions(decimal: true, signed: true) : TextInputType.text,
          decoration: const InputDecoration(labelText: 'Your answer'),
          onChanged: onChanged,
        )
      else
        Text('Your answer: ${answered(answer) ? answer : '-'}\nCorrect answer: ${correct ?? '-'}'),
    ]);
  }

  Widget _option(String type, String id, String value, Set<String> chosen, Set<String> right) {
    final picked = chosen.contains(id);
    final isRight = right.contains(id);
    final colour = isRight ? success : picked && correct != null ? brand : picked ? primary : line;
    return Padding(
      padding: const EdgeInsets.only(bottom: 8),
      child: Material(
        color: picked || isRight ? colour.withValues(alpha: 0.08) : Colors.white,
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10), side: BorderSide(color: colour, width: picked || isRight ? 2 : 1)),
        child: InkWell(
          borderRadius: BorderRadius.circular(10),
          onTap: onChanged == null
              ? null
              : () {
                  if (type == 'MSQ') {
                    final next = {...chosen};
                    picked ? next.remove(id) : next.add(id);
                    onChanged!(next.toList());
                  } else {
                    onChanged!(picked ? null : id);
                  }
                },
          child: Padding(
            padding: const EdgeInsets.all(12),
            child: Row(children: [
              Icon(
                type == 'MSQ' ? (picked ? Icons.check_box : Icons.check_box_outline_blank) : (picked ? Icons.radio_button_checked : Icons.radio_button_off),
                color: colour == line ? muted : colour,
                semanticLabel: picked ? 'Selected' : 'Not selected',
              ),
              const SizedBox(width: 10),
              Expanded(child: HtmlText(value)),
              if (isRight) const Icon(Icons.check, color: success, semanticLabel: 'Correct answer'),
            ]),
          ),
        ),
      ),
    );
  }

  /// Match the following: pick a right-hand item for each left-hand one.
  Widget _table() {
    final left = ((question['leftOptions'] as List?) ?? []).cast<Json>();
    final choices = ((question['rightOptions'] as List?) ?? []).cast<Json>();
    final picked = {if (answer is Map) ...(answer as Map).cast<String, dynamic>()};
    return Column(children: [
      for (final item in left)
        Padding(
          padding: const EdgeInsets.only(bottom: 10),
          child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
            HtmlText('${item['value']}'),
            if (choices.isNotEmpty)
              DropdownButtonFormField<String>(
                initialValue: picked['${item['id']}'] as String?,
                isExpanded: true,
                items: [for (final c in choices) DropdownMenuItem(value: '${c['id']}', child: Text('${c['value']}'.replaceAll(RegExp('<[^>]+>'), ''), overflow: TextOverflow.ellipsis))],
                onChanged: onChanged == null ? null : (v) => onChanged!({...picked, '${item['id']}': v}),
              ),
          ]),
        ),
    ]);
  }
}
