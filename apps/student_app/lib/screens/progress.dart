// My progress: courses, tests, weak chapters, attendance, fees, certificates, leaderboard.
import 'package:flutter/material.dart';

import '../core/api.dart';
import '../core/ui.dart';
import 'test_runner.dart';

class ProgressScreen extends StatelessWidget {
  const ProgressScreen({super.key});

  @override
  Widget build(BuildContext context) => Scaffold(
        appBar: AppBar(title: const Text('My progress')),
        body: Load(
          future: () async {
            final results = await Future.wait<dynamic>([api.rpc('overview'), api.rpc('leaderboard')]);
            return (overview: results[0] as Json, board: ((results[1] as Json)['rows'] as List).cast<Json>());
          },
          builder: (context, data, reload) {
            final o = data.overview;
            List<Json> list(String key) => ((o[key] as List?) ?? []).cast<Json>();
            final badges = ((o['badges'] as List?) ?? []).cast<String>();
            return PageList(children: [
              Row2(
                leading: const Icon(Icons.local_fire_department_outlined, color: brand),
                title: '${o['streak']}-day study streak',
                subtitle: o['practiceRounds'] == 1 ? '1 practice round' : '${o['practiceRounds']} practice rounds',
              ),
              if (badges.isNotEmpty) Wrap(spacing: 8, children: [for (final b in badges) Chip(label: Text(b))]),
              if (list('courses').isNotEmpty) const Heading('Courses'),
              for (final c in list('courses'))
                Row2(title: '${c['title']}', subtitle: '${c['done']} of ${c['total']} lessons'),
              if (list('tests').isNotEmpty) const Heading('Tests'),
              for (final t in list('tests').take(15))
                Row2(
                  title: '${t['title']}',
                  subtitle: '${t['score']} / ${t['maxScore']} · ${date(t['at'])}',
                  onTap: () => open(context, ReportScreen.of('${t['id']}')),
                ),
              if (list('weak').isNotEmpty) const Heading('Chapters to revise'),
              for (final w in list('weak')) Row2(title: '${w['name']}', subtitle: '${w['accuracy']}% correct'),
              if (list('attendance').isNotEmpty) const Heading('Attendance'),
              for (final a in list('attendance')) Row2(title: '${a['name']}', subtitle: 'Present ${a['present']} of ${a['total']}'),
              if (list('fees').isNotEmpty) const Heading('Fees'),
              for (final f in list('fees'))
                Row2(
                  title: '${f['title']} · ${money(f['amount'])}',
                  subtitle: f['status'] == 'paid' ? 'Paid' : 'Due ${date(f['dueDate'])}',
                  trailing: f['status'] == 'paid'
                      ? null
                      : TextButton(onPressed: () => openLink(context, '$siteUrl/student/checkout/fee/${f['id']}'), child: const Text('Pay online')),
                ),
              if (list('certificates').isNotEmpty) const Heading('Certificates'),
              for (final c in list('certificates'))
                Row2(
                  leading: const Icon(Icons.workspace_premium_outlined, color: gold),
                  title: '${c['courseTitle']}',
                  subtitle: '${c['id']}',
                  onTap: () => openLink(context, '$siteUrl/verify/${c['id']}'),
                ),
              if (data.board.isNotEmpty) const Heading('Leaderboard, last 30 days'),
              for (var i = 0; i < data.board.length; i++)
                Row2(
                  leading: Text('${i + 1}', style: const TextStyle(fontWeight: FontWeight.w800)),
                  title: '${data.board[i]['name']}${data.board[i]['me'] == true ? ' (you)' : ''}',
                  trailing: Text('${data.board[i]['points']}'),
                ),
            ]);
          },
        ),
      );
}
