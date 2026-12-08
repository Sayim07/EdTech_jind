// Talking to the CIM India server: the same API the website uses.
import 'dart:convert';
import 'dart:math';

import 'package:crypto/crypto.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:http/http.dart' as http;

/// Set with --dart-define=SITE_URL=... when building.
const siteUrl = String.fromEnvironment('SITE_URL', defaultValue: 'https://cimindia-platform.singhveeta.workers.dev');

typedef Json = Map<String, dynamic>;

class ApiError implements Exception {
  ApiError(this.message, [this.status = 0]);
  final String message;
  final int status;
  @override
  String toString() => message;
}

/// PBKDF2-SHA256 with the email as salt, exactly as the website does it. Only this key is sent.
String derivePasswordKey(({String email, String password}) input) {
  final hmac = Hmac(sha256, utf8.encode(input.password));
  final salt = utf8.encode('cimindia:${input.email.trim().toLowerCase()}');
  var block = hmac.convert([...salt, 0, 0, 0, 1]).bytes;
  final out = Uint8List.fromList(block);
  for (var i = 1; i < 210000; i++) {
    block = hmac.convert(block).bytes;
    for (var j = 0; j < out.length; j++) {
      out[j] ^= block[j];
    }
  }
  return out.map((b) => b.toRadixString(16).padLeft(2, '0')).join();
}

class Me {
  Me(Json j)
      : id = j['uid'] as String,
        email = j['email'] as String? ?? '',
        name = j['displayName'] as String? ?? '',
        role = j['role'] as String? ?? 'student',
        mustVerify = j['mustVerify'] == true,
        refCode = j['refCode'] as String?;
  final String id, email, name, role;
  final bool mustVerify;
  final String? refCode;
}

class Api extends ChangeNotifier {
  Api({http.Client? client}) : _http = client ?? http.Client();

  final http.Client _http;
  static const _store = FlutterSecureStorage();
  String? _token;
  Me? me;
  bool starting = true;

  String? get token => _token;

  Map<String, String> get _headers => {
        'User-Agent': 'CIMIndiaApp (${defaultTargetPlatform == TargetPlatform.iOS ? 'iPhone' : 'Android'})',
        if (_token != null) 'Authorization': 'Bearer $_token',
      };

  // ------------------------------------------------------------ plumbing

  Future<Json> _send(String method, String path, {Object? body, List<int>? bytes, String? type}) async {
    final request = http.Request(method, Uri.parse('$siteUrl/api$path'))..headers.addAll(_headers);
    if (body != null) {
      request.headers['Content-Type'] = 'application/json';
      request.body = jsonEncode(body);
    }
    if (bytes != null) {
      request.headers['Content-Type'] = type ?? 'application/octet-stream';
      request.bodyBytes = bytes;
    }
    final http.Response res;
    try {
      res = await http.Response.fromStream(await _http.send(request).timeout(const Duration(seconds: 60)));
    } catch (_) {
      throw ApiError('Could not reach the server. Check your connection.');
    }
    Json data = {};
    try {
      final decoded = jsonDecode(utf8.decode(res.bodyBytes));
      if (decoded is Map<String, dynamic>) data = decoded;
    } catch (_) {}
    if (res.statusCode >= 300) {
      // The session ended elsewhere (signed out, or too many devices)
      if (res.statusCode == 401 && _token != null && !path.startsWith('/auth/login')) await _forget();
      throw ApiError(data['error'] as String? ?? 'Request failed (${res.statusCode})', res.statusCode);
    }
    return data;
  }

  Future<Json> post(String path, [Object? body]) => _send('POST', path, body: body ?? {});

  /// A named server function, e.g. startTest.
  Future<dynamic> rpc(String name, [Json data = const {}]) async => (await post('/fn/$name', {'data': data}))['data'];

  Future<Json?> getDoc(String path) async => (await post('/db/get', {'path': path}))['data'] as Json?;

  /// Records of a collection, each with its `id`. `where` is a list of [field, op, value].
  Future<List<Json>> query(String path, {List<List<Object>> where = const [], List<List<String>> orderBy = const []}) async {
    final out = <Json>[];
    int? offset = 0;
    while (offset != null) {
      final page = await post('/db/query', {'path': path, 'where': where, 'orderBy': orderBy, 'offset': offset});
      for (final d in page['docs'] as List) {
        out.add({...(d['data'] as Json), 'id': d['id']});
      }
      offset = page['next'] as int?;
    }
    return out;
  }

  Future<void> setDoc(String path, Json data, {bool merge = false}) =>
      post('/db/write', {'ops': [{'type': 'set', 'path': path, 'data': data, 'merge': merge}]});

  // --------------------------------------------------------------- files

  static String _encodePath(String path) => path.split('/').map(Uri.encodeComponent).join('/');

  /// Turns an address from the server into one this phone can reach.
  static String resolve(String url) {
    final at = url.indexOf('/api/files/');
    return at < 0 ? url : '$siteUrl${url.substring(at)}';
  }

  /// A one-hour link to a private file.
  Future<String> fileUrl(String path) async => resolve((await post('/files-url', {'path': path}))['url'] as String);

  /// A private document, read with the login so no shareable link is ever made.
  Future<Uint8List> fileBytes(String path) async {
    final res = await _http.get(Uri.parse('$siteUrl/api/files/${_encodePath(path)}'), headers: _headers).timeout(const Duration(seconds: 90));
    if (res.statusCode >= 300) throw ApiError('This file could not be opened.', res.statusCode);
    return res.bodyBytes;
  }

  Future<void> upload(String path, List<int> bytes, String type) => _send('PUT', '/files/${_encodePath(path)}', bytes: bytes, type: type);

  // ------------------------------------------------------------- account

  Future<void> start() async {
    try {
      _token = await _store.read(key: 'token');
      if (_token != null) await refreshMe();
    } catch (_) {
      // No connection: stay signed out until the next try
    }
    starting = false;
    notifyListeners();
  }

  Future<void> refreshMe() async {
    final user = (await _send('GET', '/auth/me'))['user'] as Json?;
    if (user == null) return _forget();
    me = Me(user);
    notifyListeners();
  }

  Future<void> _begin(String path, Json body) async {
    final res = await post(path, body);
    _token = res['token'] as String;
    await _store.write(key: 'token', value: _token);
    me = Me(res['user'] as Json);
    notifyListeners();
  }

  Future<String> passwordKey(String email, String password) => compute(derivePasswordKey, (email: email, password: password));

  Future<void> signIn(String email, String password) async =>
      _begin('/auth/login', {'email': email.trim(), 'key': await passwordKey(email, password)});

  Future<void> signUp(String name, String email, String password) async {
    if (password.length < 8) throw ApiError('Use at least 8 characters for the password.');
    await _begin('/auth/sign-up', {'name': name.trim(), 'email': email.trim(), 'role': 'student', 'key': await passwordKey(email, password)});
  }

  Future<void> forgotPassword(String email) => post('/auth/forgot', {'email': email.trim()});

  Future<void> _forget() async {
    _token = null;
    me = null;
    await _store.delete(key: 'token');
    notifyListeners();
  }

  Future<void> signOut() async {
    try {
      await post('/auth/logout');
    } catch (_) {}
    await _forget();
  }

  Future<void> deleteAccount(String password) async {
    await post('/auth/delete', {'key': await passwordKey(me!.email, password)});
    await _forget();
  }

  Future<List<Json>> devices() async => ((await _send('GET', '/auth/sessions'))['sessions'] as List).cast<Json>();

  static String newId() {
    final random = Random.secure();
    return List.generate(10, (_) => random.nextInt(256).toRadixString(16).padLeft(2, '0')).join();
  }
}

final api = Api();
