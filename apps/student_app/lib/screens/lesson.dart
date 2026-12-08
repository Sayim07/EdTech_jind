// One lesson: video, audio, PDF, slides, infographic, reading, assignment or test.
import 'dart:async';

import 'package:file_picker/file_picker.dart';
import 'package:flutter/material.dart';
import 'package:just_audio/just_audio.dart' hide PlayerState;
import 'package:pdfrx/pdfrx.dart';
import 'package:youtube_player_iframe/youtube_player_iframe.dart';

import '../core/api.dart';
import '../core/ui.dart';
import 'chat.dart';
import 'series.dart';
import 'slides.dart';

IconData lessonIcon(String? type) => switch (type) {
      'video' => Icons.play_circle_outline,
      'audio' => Icons.headphones_outlined,
      'slides' => Icons.slideshow_outlined,
      'image' => Icons.image_outlined,
      'pdf' => Icons.picture_as_pdf_outlined,
      'assignment' => Icons.assignment_outlined,
      'test' => Icons.fact_check_outlined,
      _ => Icons.article_outlined,
    };

String lessonLabel(String? type) => switch (type) {
      'video' => 'Video',
      'audio' => 'Audio',
      'slides' => 'Slides',
      'image' => 'Infographic',
      'pdf' => 'PDF',
      'assignment' => 'Assignment',
      'test' => 'Test',
      _ => 'Reading',
    };

class LessonScreen extends StatefulWidget {
  const LessonScreen({super.key, required this.course, required this.lessons, required this.start, required this.joined});
  final Json course;
  final List<Json> lessons;
  final int start;
  final bool joined;
  @override
  State<LessonScreen> createState() => _LessonScreenState();
}

class _LessonScreenState extends State<LessonScreen> {
  late int _index = widget.start;
  Json _progress = {};

  String get _courseId => widget.course['id'] as String;
  Json get _lesson => widget.lessons[_index];
  String get _lessonId => _lesson['id'] as String;
  String get _progressPath => 'progress/${api.me!.id}_$_courseId';

  @override
  void initState() {
    super.initState();
    _loadProgress();
  }

  Future<void> _loadProgress() async {
    try {
      final found = await api.getDoc(_progressPath);
      if (mounted) setState(() => _progress = found ?? {});
    } catch (_) {}
  }

  Future<void> _save(Json patch) async {
    if (!widget.joined) return;
    try {
      await api.setDoc(
        _progressPath,
        {...patch, 'userId': api.me!.id, 'courseId': _courseId, 'updatedAt': DateTime.now().millisecondsSinceEpoch},
        merge: true,
      );
    } catch (_) {
      // Saved again at the next step
    }
  }

  bool get _done => (_progress['completed'] as Json?)?[_lessonId] == true;

  Future<void> _setDone(bool done) async {
    final id = _lessonId;
    setState(() => _progress = {..._progress, 'completed': {...(_progress['completed'] as Json? ?? {}), id: done}});
    await _save({'completed': {id: done}, 'lastLessonId': id});
  }

  void _position(int seconds) => _save({'positions': {_lessonId: seconds}, 'lastLessonId': _lessonId});

  bool _canOpen(int i) => i >= 0 && i < widget.lessons.length && (widget.joined || widget.lessons[i]['isFreePreview'] == true);

  Widget _content(Json content) {
    final startAt = ((_progress['positions'] as Json?)?[_lessonId] as num?)?.toInt() ?? 0;
    final watermark = api.me!.email;
    final key = ValueKey(_lessonId);
    return switch (_lesson['type'] as String?) {
      'video' => VideoView(key: key, videoId: content['youtubeId'] as String? ?? '', startAt: startAt, onPosition: _position, onEnded: () => _setDone(true)),
      'audio' => AudioView(key: key, path: content['filePath'] as String? ?? '', startAt: startAt, onPosition: _position, onEnded: () => _setDone(true)),
      'pdf' => PdfView(key: key, path: content['pdfPath'] as String? ?? '', watermark: watermark),
      'image' => ImageView(key: key, path: content['filePath'] as String? ?? '', watermark: watermark),
      'slides' => SlidesCard(key: key, courseId: _courseId, lessonId: _lessonId),
      'assignment' => AssignmentView(key: key, course: widget.course, lesson: _lesson, content: content, onSubmitted: () => _setDone(true)),
      'test' => TestLink(key: key, courseId: _courseId, seriesId: content['seriesId'] as String? ?? '', testId: content['testId'] as String? ?? ''),
      _ => Card(child: Padding(padding: const EdgeInsets.all(16), child: SelectableText(content['noteText'] as String? ?? '', style: const TextStyle(height: 1.5)))),
    };
  }

  @override
  Widget build(BuildContext context) {
    final type = _lesson['type'] as String?;
    return Scaffold(
      appBar: AppBar(title: Text(widget.course['title'] as String? ?? 'Lesson')),
      body: ListView(
        key: ValueKey(_lessonId),
        padding: EdgeInsets.fromLTRB(16, 16, 16, 32 + MediaQuery.paddingOf(context).bottom),
        children: [
          Text(_lesson['title'] as String? ?? '', style: const TextStyle(fontSize: 20, fontWeight: FontWeight.w800, color: navy)),
          Text(lessonLabel(type), style: const TextStyle(color: muted)),
          const SizedBox(height: 12),
          FutureBuilder<Json?>(
            key: ValueKey('content-$_lessonId'),
            future: api.getDoc('courses/$_courseId/content/$_lessonId'),
            builder: (context, snap) {
              if (snap.hasError) return Empty('${snap.error}');
              if (snap.connectionState != ConnectionState.done) return const SizedBox(height: 180, child: Center(child: CircularProgressIndicator()));
              return snap.data == null ? const Empty('This lesson has no content yet.') : _content(snap.data!);
            },
          ),
          const SizedBox(height: 16),
          if (widget.joined && type != 'assignment' && type != 'test')
            OutlinedButton.icon(
              onPressed: () => _setDone(!_done),
              icon: Icon(_done ? Icons.check_circle : Icons.check_circle_outline, color: _done ? success : null),
              label: Text(_done ? 'Completed' : 'Mark as complete'),
            ),
          const SizedBox(height: 10),
          Row(children: [
            Expanded(child: OutlinedButton(onPressed: _canOpen(_index - 1) ? () => setState(() => _index--) : null, child: const Text('Previous'))),
            const SizedBox(width: 10),
            Expanded(child: FilledButton(onPressed: _canOpen(_index + 1) ? () => setState(() => _index++) : null, child: const Text('Next'))),
          ]),
          if (widget.joined)
            LessonExtras(
              key: ValueKey('extras-$_lessonId'),
              course: widget.course,
              lesson: _lesson,
              finished: widget.lessons.every((l) => (_progress['completed'] as Json?)?[l['id']] == true),
            ),
        ],
      ),
    );
  }
}

// ------------------------------------------------------------------ video

class VideoView extends StatefulWidget {
  const VideoView({super.key, required this.videoId, required this.startAt, required this.onPosition, required this.onEnded});
  final String videoId;
  final int startAt;
  final void Function(int seconds) onPosition;
  final VoidCallback onEnded;
  @override
  State<VideoView> createState() => _VideoViewState();
}

class _VideoViewState extends State<VideoView> {
  late final YoutubePlayerController _controller = YoutubePlayerController.fromVideoId(
    videoId: widget.videoId,
    startSeconds: widget.startAt.toDouble(),
    autoPlay: false,
    // YouTube's own buttons (title, share, "Watch on YouTube") hand out the video address, so none are shown
    params: const YoutubePlayerParams(showControls: false, pointerEvents: PointerEvents.none, enableKeyboard: false, strictRelatedVideos: true),
  );
  StreamSubscription<YoutubePlayerValue>? _state;
  Timer? _timer;
  bool _ended = false;

  @override
  void initState() {
    super.initState();
    _state = _controller.listen((value) {
      if (value.playerState == PlayerState.ended && !_ended) {
        _ended = true;
        widget.onEnded();
      }
    });
    _timer = Timer.periodic(const Duration(seconds: 15), (_) async {
      if (await _controller.playerState == PlayerState.playing) widget.onPosition((await _controller.currentTime).floor());
    });
  }

  @override
  void dispose() {
    _timer?.cancel();
    _state?.cancel();
    _controller.close();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => ClipRRect(
        borderRadius: BorderRadius.circular(12),
        child: YoutubePlayer(
          controller: _controller,
          aspectRatio: 16 / 9,
          enableFullScreenOnVerticalDrag: false,
          controlsBuilder: (context, fullscreen) => _VideoControls(_controller, fullscreen: fullscreen, watermark: api.me!.email),
        ),
      );
}

/// Our own controls on a layer that takes every touch, so nothing of YouTube's can be pressed.
class _VideoControls extends StatelessWidget {
  const _VideoControls(this.video, {required this.fullscreen, required this.watermark});
  final YoutubePlayerController video;
  final bool fullscreen;
  final String watermark;

  Future<void> _jump(int seconds) async => video.seekTo(seconds: (await video.currentTime) + seconds, allowSeekAhead: true);

  @override
  Widget build(BuildContext context) => StreamBuilder<YoutubePlayerValue>(
        stream: video.stream,
        initialData: video.value,
        builder: (context, snap) {
          final playing = snap.data!.playerState == PlayerState.playing || snap.data!.playerState == PlayerState.buffering;
          void toggle() => playing ? video.pauseVideo() : video.playVideo();
          return GestureDetector(
            behavior: HitTestBehavior.opaque,
            onTap: toggle,
            onLongPress: () {},
            child: Container(
              // The picture is covered while stopped, because YouTube then shows its title and links
              color: playing ? Colors.transparent : Colors.black,
              child: Stack(children: [
                if (!playing) const Center(child: Icon(Icons.play_circle_fill, size: 64, color: Colors.white)),
                Positioned(top: 8, right: 10, child: Text(watermark, style: const TextStyle(color: Colors.white54, fontSize: 11))),
                Positioned(
                  left: 0,
                  right: 0,
                  bottom: 0,
                  child: Row(children: [
                    IconButton(tooltip: playing ? 'Pause' : 'Play', color: Colors.white, icon: Icon(playing ? Icons.pause : Icons.play_arrow), onPressed: toggle),
                    IconButton(tooltip: 'Back 10 seconds', color: Colors.white, icon: const Icon(Icons.replay_10), onPressed: () => _jump(-10)),
                    IconButton(tooltip: 'Forward 10 seconds', color: Colors.white, icon: const Icon(Icons.forward_10), onPressed: () => _jump(10)),
                    Expanded(
                      child: StreamBuilder<YoutubeVideoState>(
                        stream: video.videoStateStream,
                        builder: (context, state) {
                          final length = video.metadata.duration.inSeconds.toDouble();
                          final at = (state.data?.position.inSeconds ?? 0).toDouble();
                          return Slider(
                            value: length > 0 ? at.clamp(0, length) : 0,
                            max: length > 0 ? length : 1,
                            activeColor: gold,
                            inactiveColor: Colors.white24,
                            onChanged: length > 0 ? (v) => video.seekTo(seconds: v, allowSeekAhead: true) : null,
                          );
                        },
                      ),
                    ),
                    IconButton(
                      tooltip: fullscreen ? 'Leave full screen' : 'Full screen',
                      color: Colors.white,
                      icon: Icon(fullscreen ? Icons.fullscreen_exit : Icons.fullscreen),
                      onPressed: () => video.toggleFullScreen(),
                    ),
                  ]),
                ),
              ]),
            ),
          );
        },
      );
}

// ------------------------------------------------------------------ audio

class AudioView extends StatefulWidget {
  const AudioView({super.key, required this.path, required this.startAt, required this.onPosition, required this.onEnded});
  final String path;
  final int startAt;
  final void Function(int seconds) onPosition;
  final VoidCallback onEnded;
  @override
  State<AudioView> createState() => _AudioViewState();
}

class _AudioViewState extends State<AudioView> {
  final _player = AudioPlayer();
  final _subscriptions = <StreamSubscription<Object?>>[];
  Object? _error;
  late int _saved = widget.startAt;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    try {
      final duration = await _player.setUrl(await api.fileUrl(widget.path));
      if (widget.startAt > 0 && duration != null && widget.startAt < duration.inSeconds - 5) {
        await _player.seek(Duration(seconds: widget.startAt));
      }
      // The length is known now; show it and enable the buttons
      if (!mounted) return;
      setState(() {});
      _subscriptions
        ..add(_player.positionStream.listen((p) {
          if ((p.inSeconds - _saved).abs() >= 15) {
            _saved = p.inSeconds;
            widget.onPosition(_saved);
          }
        }))
        ..add(_player.processingStateStream.listen((s) {
          if (s == ProcessingState.completed) widget.onEnded();
        }));
    } catch (e) {
      if (mounted) setState(() => _error = e);
    }
  }

  @override
  void dispose() {
    for (final s in _subscriptions) {
      s.cancel();
    }
    _player.dispose();
    super.dispose();
  }

  static String _clock(Duration d) => '${d.inMinutes}:${(d.inSeconds % 60).toString().padLeft(2, '0')}';

  @override
  Widget build(BuildContext context) {
    if (_error != null) return const Empty('This recording could not be played. Try again later or tell your teacher.');
    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(color: primary, borderRadius: BorderRadius.circular(14)),
      child: StreamBuilder<Duration>(
        stream: _player.positionStream,
        builder: (context, snap) {
          final total = _player.duration ?? Duration.zero;
          final at = snap.data ?? Duration.zero;
          final max = total.inMilliseconds.toDouble();
          return Column(children: [
            Slider(
              value: at.inMilliseconds.toDouble().clamp(0, max),
              max: max <= 0 ? 1 : max,
              activeColor: gold,
              inactiveColor: Colors.white24,
              onChanged: max <= 0 ? null : (v) => _player.seek(Duration(milliseconds: v.round())),
            ),
            Row(children: [
              Text(_clock(at), style: const TextStyle(color: Colors.white70)),
              const Spacer(),
              IconButton(tooltip: 'Back 10 seconds', color: Colors.white, icon: const Icon(Icons.replay_10), onPressed: () => _player.seek(at - const Duration(seconds: 10))),
              StreamBuilder<bool>(
                stream: _player.playerStateStream.map((s) => s.playing && s.processingState != ProcessingState.completed),
                builder: (context, state) {
                  final playing = state.data ?? false;
                  return IconButton(
                    tooltip: playing ? 'Pause' : 'Play',
                    iconSize: 48,
                    color: Colors.white,
                    disabledColor: Colors.white38,
                    icon: Icon(playing ? Icons.pause_circle_filled : Icons.play_circle_fill),
                    onPressed: max <= 0
                        ? null
                        : () async {
                            if (playing) return _player.pause();
                            if (_player.processingState == ProcessingState.completed) await _player.seek(Duration.zero);
                            await _player.play();
                          },
                  );
                },
              ),
              IconButton(tooltip: 'Forward 10 seconds', color: Colors.white, icon: const Icon(Icons.forward_10), onPressed: () => _player.seek(at + const Duration(seconds: 10))),
              const Spacer(),
              Text(_clock(total), style: const TextStyle(color: Colors.white70)),
            ]),
          ]);
        },
      ),
    );
  }
}

// -------------------------------------------------------------- documents

/// The student's email, faintly, over protected material.
class Watermark extends StatelessWidget {
  const Watermark(this.text, {super.key});
  final String text;
  @override
  Widget build(BuildContext context) => IgnorePointer(
        child: Column(
          mainAxisAlignment: MainAxisAlignment.spaceEvenly,
          children: List.generate(
            3,
            (_) => Transform.rotate(angle: -0.45, child: Text(text, style: const TextStyle(color: Color(0x33505064), fontSize: 18, fontWeight: FontWeight.w600))),
          ),
        ),
      );
}

class PdfView extends StatelessWidget {
  const PdfView({super.key, required this.path, required this.watermark});
  final String path, watermark;
  @override
  Widget build(BuildContext context) => SizedBox(
        height: MediaQuery.sizeOf(context).height * 0.65,
        child: FutureBuilder(
          future: api.fileBytes(path),
          builder: (context, snap) {
            if (snap.hasError) return Empty('${snap.error}');
            if (!snap.hasData) return const Center(child: CircularProgressIndicator());
            return Stack(children: [
              PdfViewer.data(snap.data!, sourceName: path),
              Positioned.fill(child: Watermark(watermark)),
            ]);
          },
        ),
      );
}

/// A course document or picture on its own page.
class DocumentPage extends StatelessWidget {
  const DocumentPage({super.key, required this.path, required this.title});
  final String path, title;
  @override
  Widget build(BuildContext context) => Scaffold(
        appBar: AppBar(title: Text(title)),
        body: path.toLowerCase().endsWith('.pdf')
            ? PdfView(path: path, watermark: api.me?.email ?? '')
            : SingleChildScrollView(child: ImageView(path: path, watermark: api.me?.email ?? '')),
      );
}

class ImageView extends StatelessWidget {
  const ImageView({super.key, required this.path, required this.watermark});
  final String path, watermark;
  @override
  Widget build(BuildContext context) => FutureBuilder<String>(
        future: api.fileUrl(path),
        builder: (context, snap) {
          if (snap.hasError) return Empty('${snap.error}');
          if (!snap.hasData) return const SizedBox(height: 200, child: Center(child: CircularProgressIndicator()));
          final image = Image.network(snap.data!, errorBuilder: (_, _, _) => const Empty('The picture could not be loaded.'));
          return Column(children: [
            GestureDetector(
              onTap: () => open(
                context,
                Scaffold(
                  backgroundColor: Colors.black,
                  appBar: AppBar(backgroundColor: Colors.black, foregroundColor: Colors.white),
                  body: Stack(children: [
                    Positioned.fill(child: InteractiveViewer(maxScale: 8, child: Center(child: image))),
                    Positioned.fill(child: Watermark(watermark)),
                  ]),
                ),
              ),
              child: Stack(children: [image, Positioned.fill(child: Watermark(watermark))]),
            ),
            const Padding(padding: EdgeInsets.only(top: 6), child: Text('Tap the picture to zoom.', style: TextStyle(color: muted, fontSize: 12))),
          ]);
        },
      );
}

// ------------------------------------------------------------- assignment

class AssignmentView extends StatefulWidget {
  const AssignmentView({super.key, required this.course, required this.lesson, required this.content, required this.onSubmitted});
  final Json course, lesson, content;
  final VoidCallback onSubmitted;
  @override
  State<AssignmentView> createState() => _AssignmentViewState();
}

class _AssignmentViewState extends State<AssignmentView> {
  final _note = TextEditingController();
  late Future<Json?> _submission = _fetch();
  bool _busy = false;

  Future<Json?> _fetch() => api.getDoc('submissions/${api.me!.id}_${widget.lesson['id']}');

  @override
  void dispose() {
    _note.dispose();
    super.dispose();
  }

  Future<void> _upload() async {
    final file = await FilePicker.pickFile();
    if (file == null || !mounted) return;
    if ((await file.length() ?? 0) > 15 * 1024 * 1024) {
      if (mounted) toast(context, 'Files up to 15 MB are allowed.');
      return;
    }
    if (!mounted) return;
    setState(() => _busy = true);
    await attempt(context, () async {
      final me = api.me!;
      final safe = file.name.replaceAll(RegExp(r'[^A-Za-z0-9._-]+'), '_');
      final path = 'submissions/${me.id}/${widget.lesson['id']}/${DateTime.now().millisecondsSinceEpoch}-$safe';
      const types = {'pdf': 'application/pdf', 'jpg': 'image/jpeg', 'jpeg': 'image/jpeg', 'png': 'image/png'};
      await api.upload(path, await file.readAsBytes(), types[file.name.split('.').last.toLowerCase()] ?? 'application/octet-stream');
      await api.setDoc('submissions/${me.id}_${widget.lesson['id']}', {
        'userId': me.id,
        'userName': me.name,
        'userEmail': me.email,
        'courseId': widget.course['id'],
        'courseTitle': widget.course['title'],
        'lessonId': widget.lesson['id'],
        'lessonTitle': widget.lesson['title'],
        'filePath': path,
        'fileName': file.name,
        if (_note.text.trim().isNotEmpty) 'note': _note.text.trim(),
        if (widget.content['maxMarks'] != null) 'maxMarks': widget.content['maxMarks'],
        'status': 'submitted',
        'submittedAt': DateTime.now().millisecondsSinceEpoch,
      });
      widget.onSubmitted();
      _submission = _fetch();
      if (mounted) toast(context, 'Submitted.');
    });
    if (mounted) setState(() => _busy = false);
  }

  @override
  Widget build(BuildContext context) {
    final attachment = widget.content['attachmentPath'] as String?;
    return Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
      Card(
        child: Padding(
          padding: const EdgeInsets.all(16),
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Text(widget.content['instructions'] as String? ?? ''),
            if (widget.content['dueDate'] != null) Text('Due ${date(widget.content['dueDate'])}', style: const TextStyle(color: muted)),
            if (widget.content['maxMarks'] != null) Text('Marks: ${widget.content['maxMarks']}', style: const TextStyle(color: muted)),
            if (attachment != null && attachment.isNotEmpty)
              TextButton.icon(
                onPressed: () => open(context, DocumentPage(path: attachment, title: 'Question file')),
                icon: const Icon(Icons.attach_file),
                label: const Text('Open the question file'),
              ),
          ]),
        ),
      ),
      const SizedBox(height: 10),
      FutureBuilder<Json?>(
        future: _submission,
        builder: (context, snap) {
          if (snap.connectionState != ConnectionState.done) return const LinearProgressIndicator();
          if (snap.hasError) return Empty('${snap.error}');
          final sent = snap.data;
          if (sent?['status'] == 'graded') {
            return Row2(
              leading: const Icon(Icons.verified_outlined, color: success),
              title: 'Checked: ${sent!['marks'] ?? '-'} / ${sent['maxMarks'] ?? '-'}',
              subtitle: sent['feedback'] as String?,
            );
          }
          return Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
            if (sent != null) Row2(title: 'Submitted: ${sent['fileName']}', subtitle: date(sent['submittedAt'], time: true)),
            TextField(controller: _note, decoration: const InputDecoration(labelText: 'Note for your teacher (optional)'), maxLines: 2),
            const SizedBox(height: 10),
            FilledButton.icon(
              onPressed: _busy ? null : _upload,
              icon: const Icon(Icons.upload_file),
              label: Text(_busy ? 'Uploading…' : sent == null ? 'Choose a file and submit' : 'Replace the file'),
            ),
          ]);
        },
      ),
    ]);
  }
}

// ------------------------------------------------ notes, doubts, certificate

class LessonExtras extends StatefulWidget {
  const LessonExtras({super.key, required this.course, required this.lesson, required this.finished});
  final Json course, lesson;
  final bool finished;
  @override
  State<LessonExtras> createState() => _LessonExtrasState();
}

class _LessonExtrasState extends State<LessonExtras> {
  final _text = TextEditingController();
  Json _note = {};
  String get _path => 'notes/${api.me!.id}_${widget.lesson['id']}';

  @override
  void initState() {
    super.initState();
    api.getDoc(_path).then((n) {
      if (!mounted) return;
      setState(() => _note = n ?? {});
      _text.text = _note['text'] as String? ?? '';
    }).ignore();
  }

  @override
  void dispose() {
    _text.dispose();
    super.dispose();
  }

  Future<void> _save(Json changes) async {
    final next = {
      ..._note,
      ...changes,
      'userId': api.me!.id,
      'courseId': widget.course['id'],
      'courseTitle': widget.course['title'],
      'lessonId': widget.lesson['id'],
      'lessonTitle': widget.lesson['title'],
      'updatedAt': DateTime.now().millisecondsSinceEpoch,
    };
    await attempt(context, () async {
      await api.setDoc(_path, next);
      if (mounted) setState(() => _note = next);
    });
  }

  @override
  Widget build(BuildContext context) {
    final saved = _note['bookmarked'] == true;
    return Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
      if (widget.finished) ...[
        const Heading('You finished this course'),
        FilledButton.icon(
          onPressed: () => attempt(context, () async {
            final out = await api.rpc('claimCertificate', {'courseId': widget.course['id']}) as Json;
            if (context.mounted) await openLink(context, '$siteUrl/verify/${out['code']}');
          }),
          icon: const Icon(Icons.workspace_premium_outlined),
          label: const Text('Get certificate'),
        ),
      ],
      Heading(
        'My note',
        trailing: IconButton(
          tooltip: saved ? 'Remove from saved lessons' : 'Save lesson',
          icon: Icon(saved ? Icons.bookmark : Icons.bookmark_border, color: primary),
          onPressed: () => _save({'bookmarked': !saved}),
        ),
      ),
      TextField(controller: _text, maxLines: 4, maxLength: 5000, decoration: const InputDecoration(hintText: 'Only you can see this.')),
      OutlinedButton(onPressed: () => _save({'text': _text.text}), child: const Text('Save note')),
      const SizedBox(height: 10),
      OutlinedButton.icon(
        onPressed: () => open(context, ChatScreen(room: 'lesson:${widget.course['id']}:${widget.lesson['id']}', title: 'Doubts')),
        icon: const Icon(Icons.forum_outlined),
        label: const Text('Doubts for this lesson'),
      ),
    ]);
  }
}
