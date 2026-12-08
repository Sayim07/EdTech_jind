// Chat with teachers, course and batch groups, and doubts under a lesson.
import 'dart:async';

import 'package:flutter/material.dart';

import '../core/api.dart';
import '../core/ui.dart';

class ChatRoomsScreen extends StatelessWidget {
  const ChatRoomsScreen({super.key});

  @override
  Widget build(BuildContext context) => Scaffold(
        appBar: AppBar(title: const Text('Chat')),
        body: Load(
          future: () async => await api.rpc('chatRooms') as Json,
          builder: (context, data, reload) {
            final rooms = (data['rooms'] as List).cast<Json>();
            final teachers = (data['teachers'] as List).cast<Json>();
            Future<void> enter(String room, String name) async {
              await open(context, ChatScreen(room: room, title: name));
              await reload();
            }

            return PageList(children: [
              if (rooms.isEmpty) const Empty('Course and batch chats appear here. You can also write to a teacher below.'),
              for (final r in rooms)
                Row2(
                  leading: Icon(r['kind'] == 'direct' ? Icons.person_outline : Icons.groups_outlined, color: primary),
                  title: '${r['title']}',
                  subtitle: '${r['last'] ?? ''}',
                  trailing: (r['unread'] as num? ?? 0) > 0 ? Badge(label: Text('${r['unread']}')) : const Icon(Icons.chevron_right),
                  onTap: () => enter('${r['id']}', '${r['title']}'),
                ),
              if (teachers.isNotEmpty) const Heading('Write to a teacher'),
              for (final t in teachers)
                Row2(title: '${t['name']}', onTap: () => enter('dm:${api.me!.id}:${t['id']}', '${t['name']}')),
            ]);
          },
        ),
      );
}

class ChatScreen extends StatefulWidget {
  const ChatScreen({super.key, required this.room, required this.title});
  final String room, title;
  @override
  State<ChatScreen> createState() => _ChatScreenState();
}

class _ChatScreenState extends State<ChatScreen> {
  final _messages = <Json>[];
  final _text = TextEditingController();
  Timer? _timer;
  bool _loading = true, _fetching = false, _sending = false;
  String? _error;

  @override
  void initState() {
    super.initState();
    _fetch();
    _timer = Timer.periodic(const Duration(seconds: 5), (_) => _fetch());
  }

  @override
  void dispose() {
    _timer?.cancel();
    _text.dispose();
    super.dispose();
  }

  void _add(Iterable<Json> more) {
    final have = _messages.map((m) => m['id']).toSet();
    _messages.addAll(more.where((m) => !have.contains(m['id'])));
    _messages.sort((a, b) => (a['at'] as num).compareTo(b['at'] as num));
  }

  Future<void> _fetch() async {
    if (_fetching) return;
    _fetching = true;
    try {
      final out = await api.rpc('chatMessages', {'room': widget.room, 'after': _messages.isEmpty ? 0 : _messages.last['at']}) as Json;
      if (mounted) {
        setState(() {
          _add((out['messages'] as List).cast<Json>());
          _error = null;
          _loading = false;
        });
      }
    } catch (e) {
      if (mounted) {
        setState(() {
          _error = '$e';
          _loading = false;
        });
      }
    }
    _fetching = false;
  }

  Future<void> _send() async {
    final text = _text.text.trim();
    if (text.isEmpty || _sending) return;
    setState(() => _sending = true);
    await attempt(context, () async {
      final out = await api.rpc('chatSend', {'room': widget.room, 'text': text}) as Json;
      _text.clear();
      _add([out['message'] as Json]);
    });
    if (mounted) setState(() => _sending = false);
  }

  @override
  Widget build(BuildContext context) => Scaffold(
        appBar: AppBar(title: Text(widget.title)),
        body: Column(children: [
          if (_error != null) Padding(padding: const EdgeInsets.all(8), child: Text(_error!, style: const TextStyle(color: brand))),
          Expanded(
            child: _loading
                ? const Center(child: CircularProgressIndicator())
                : _messages.isEmpty
                    ? const Empty('No messages yet. Say hello.')
                    : ListView.builder(
                        reverse: true,
                        padding: const EdgeInsets.all(12),
                        itemCount: _messages.length,
                        itemBuilder: (context, i) => _bubble(_messages[_messages.length - 1 - i]),
                      ),
          ),
          SafeArea(
            child: Padding(
              padding: const EdgeInsets.all(10),
              child: Row(children: [
                Expanded(
                  child: TextField(
                    controller: _text,
                    minLines: 1,
                    maxLines: 4,
                    textCapitalization: TextCapitalization.sentences,
                    decoration: const InputDecoration(hintText: 'Message', isDense: true),
                  ),
                ),
                const SizedBox(width: 8),
                IconButton.filled(tooltip: 'Send', onPressed: _sending ? null : _send, icon: const Icon(Icons.send)),
              ]),
            ),
          ),
        ]),
      );

  Widget _bubble(Json m) {
    final mine = m['userId'] == api.me?.id;
    return Align(
      alignment: mine ? Alignment.centerRight : Alignment.centerLeft,
      child: Container(
        margin: const EdgeInsets.only(bottom: 8),
        padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
        constraints: BoxConstraints(maxWidth: MediaQuery.sizeOf(context).width * 0.8),
        decoration: BoxDecoration(color: mine ? primary : Colors.white, borderRadius: BorderRadius.circular(14), border: Border.all(color: mine ? primary : line)),
        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          if (!mine) Text('${m['name']}', style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w700, color: brand)),
          Text('${m['text']}', style: TextStyle(color: mine ? Colors.white : navy)),
          Text(date(m['at'], time: true), style: TextStyle(fontSize: 10, color: mine ? Colors.white70 : muted)),
        ]),
      ),
    );
  }
}
