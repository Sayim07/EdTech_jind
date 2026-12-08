// Log in, create an account, forgot password and confirm email.
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../core/api.dart';
import '../core/ui.dart';

class LoginScreen extends StatefulWidget {
  const LoginScreen({super.key});
  @override
  State<LoginScreen> createState() => _LoginScreenState();
}

class _LoginScreenState extends State<LoginScreen> {
  final _form = GlobalKey<FormState>();
  final _name = TextEditingController();
  final _email = TextEditingController();
  final _password = TextEditingController();
  bool _register = false, _busy = false, _show = false, _agreed = false;
  String? _error;

  @override
  void dispose() {
    _name.dispose();
    _email.dispose();
    _password.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    if (!_form.currentState!.validate()) return;
    if (_register && !_agreed) return setState(() => _error = 'Please accept the terms and privacy policy.');
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      if (_register) {
        await api.signUp(_name.text, _email.text, _password.text);
      } else {
        await api.signIn(_email.text, _password.text);
      }
      TextInput.finishAutofillContext();
    } catch (e) {
      if (mounted) setState(() => _error = '$e');
    }
    if (mounted) setState(() => _busy = false);
  }

  Future<void> _forgot() async {
    if (_email.text.trim().isEmpty) return setState(() => _error = 'Enter your email first.');
    await attempt(context, () async {
      await api.forgotPassword(_email.text);
      if (mounted) toast(context, 'If an account exists for this email, a reset link is on its way.');
    });
  }

  @override
  Widget build(BuildContext context) {
    return AnnotatedRegion<SystemUiOverlayStyle>(
      // Light status bar icons on the navy header
      value: SystemUiOverlayStyle.light,
      child: Scaffold(
      backgroundColor: navy,
      body: SafeArea(
        bottom: false,
        child: LayoutBuilder(
          builder: (context, box) => SingleChildScrollView(
            child: ConstrainedBox(
              constraints: BoxConstraints(minHeight: box.maxHeight),
              child: IntrinsicHeight(
                child: Column(children: [
                  const SizedBox(height: 28),
                  Container(
                    width: 96,
                    height: 96,
                    padding: const EdgeInsets.all(8),
                    decoration: const BoxDecoration(color: Colors.white, shape: BoxShape.circle),
                    child: Image.asset('assets/logo.png'),
                  ),
                  const SizedBox(height: 14),
                  const Text('Central Institute of Management', textAlign: TextAlign.center, style: TextStyle(color: Colors.white, fontSize: 20, fontWeight: FontWeight.w800)),
                  const SizedBox(height: 4),
                  const Text('Professionals in management since 1978', style: TextStyle(color: Colors.white70)),
                  const SizedBox(height: 24),
                  Expanded(
                    child: Container(
                      width: double.infinity,
                      decoration: const BoxDecoration(color: paper, borderRadius: BorderRadius.vertical(top: Radius.circular(28))),
                      padding: EdgeInsets.fromLTRB(20, 24, 20, 24 + MediaQuery.paddingOf(context).bottom),
                      child: Center(
                        heightFactor: 1,
                        child: ConstrainedBox(constraints: const BoxConstraints(maxWidth: 420), child: _fields()),
                      ),
                    ),
                  ),
                ]),
              ),
            ),
          ),
        ),
      ),
      ),
    );
  }

  Widget _fields() => AutofillGroup(
        child: Form(
          key: _form,
          child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
            Text(_register ? 'Create your account' : 'Log in', style: const TextStyle(fontSize: 24, fontWeight: FontWeight.w800, color: navy)),
            const SizedBox(height: 4),
            Text(_register ? 'It takes a minute.' : 'Welcome back. Continue your programme.', style: const TextStyle(color: muted)),
            const SizedBox(height: 20),
            if (_register) ...[
              TextFormField(
                controller: _name,
                textCapitalization: TextCapitalization.words,
                autofillHints: const [AutofillHints.name],
                textInputAction: TextInputAction.next,
                decoration: const InputDecoration(labelText: 'Full name'),
                validator: (v) => (v ?? '').trim().isEmpty ? 'Enter your name' : null,
              ),
              const SizedBox(height: 14),
            ],
            TextFormField(
              controller: _email,
              keyboardType: TextInputType.emailAddress,
              autofillHints: const [AutofillHints.email],
              textInputAction: TextInputAction.next,
              autocorrect: false,
              decoration: const InputDecoration(labelText: 'Email'),
              validator: (v) => RegExp(r'^[^@\s]+@[^@\s]+\.[^@\s]+$').hasMatch((v ?? '').trim()) ? null : 'Enter a valid email address',
            ),
            const SizedBox(height: 14),
            TextFormField(
              controller: _password,
              obscureText: !_show,
              autofillHints: [_register ? AutofillHints.newPassword : AutofillHints.password],
              onFieldSubmitted: (_) => _submit(),
              decoration: InputDecoration(
                labelText: 'Password',
                suffixIcon: IconButton(
                  tooltip: _show ? 'Hide password' : 'Show password',
                  icon: Icon(_show ? Icons.visibility_off_outlined : Icons.visibility_outlined),
                  onPressed: () => setState(() => _show = !_show),
                ),
              ),
              validator: (v) => (v ?? '').isEmpty
                  ? 'Enter your password'
                  : _register && v!.length < 8
                      ? 'Use at least 8 characters'
                      : null,
            ),
            if (!_register) Align(alignment: Alignment.centerRight, child: TextButton(onPressed: _forgot, child: const Text('Forgot password?'))),
            if (_register) ...[
              CheckboxListTile(
                value: _agreed,
                contentPadding: EdgeInsets.zero,
                controlAffinity: ListTileControlAffinity.leading,
                title: const Text('I accept the terms and the privacy policy. If I am under 18, my parent or guardian agrees.', style: TextStyle(fontSize: 13)),
                onChanged: (v) => setState(() => _agreed = v ?? false),
              ),
              Wrap(alignment: WrapAlignment.center, children: [
                TextButton(onPressed: () => openLink(context, '$siteUrl/terms'), child: const Text('Terms')),
                TextButton(onPressed: () => openLink(context, '$siteUrl/privacy'), child: const Text('Privacy policy')),
              ]),
            ],
            if (_error != null) Padding(padding: const EdgeInsets.symmetric(vertical: 8), child: Text(_error!, style: const TextStyle(color: brand))),
            const SizedBox(height: 8),
            FilledButton(
              onPressed: _busy ? null : _submit,
              child: _busy ? const SizedBox(width: 22, height: 22, child: CircularProgressIndicator(strokeWidth: 2.5)) : Text(_register ? 'Create account' : 'Log in'),
            ),
            const SizedBox(height: 10),
            TextButton(
              onPressed: _busy
                  ? null
                  : () => setState(() {
                        _register = !_register;
                        _error = null;
                      }),
              child: Text(_register ? 'Already have an account? Log in' : 'New to CIM India? Create an account'),
            ),
          ]),
        ),
      );
}

class VerifyEmailScreen extends StatelessWidget {
  const VerifyEmailScreen({super.key});
  @override
  Widget build(BuildContext context) => Scaffold(
        appBar: AppBar(title: const Text('Confirm your email')),
        body: Padding(
          padding: const EdgeInsets.all(24),
          child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
            Text('We sent a link to ${api.me?.email}. Open it, then come back here.'),
            const SizedBox(height: 20),
            FilledButton(
              onPressed: () => attempt(context, () async {
                await api.refreshMe();
                if (context.mounted && api.me?.mustVerify == true) toast(context, 'Not confirmed yet. Check your inbox and spam folder.');
              }),
              child: const Text('I have confirmed it'),
            ),
            const SizedBox(height: 10),
            OutlinedButton(
              onPressed: () => attempt(context, () async {
                await api.post('/auth/verify/send');
                if (context.mounted) toast(context, 'Sent again.');
              }),
              child: const Text('Send the link again'),
            ),
            TextButton(onPressed: api.signOut, child: const Text('Log out')),
          ]),
        ),
      );
}

/// The app is for students; staff panels are on the website.
class StaffNotice extends StatelessWidget {
  const StaffNotice({super.key});
  @override
  Widget build(BuildContext context) {
    final role = api.me?.role ?? 'faculty';
    return Scaffold(
      appBar: AppBar(title: const Text('Staff account')),
      body: Padding(
        padding: const EdgeInsets.all(24),
        child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
          const Text('This app is for students. Staff tools are on the website, which also works on a phone.'),
          const SizedBox(height: 20),
          FilledButton(onPressed: () => openLink(context, '$siteUrl/$role'), child: const Text('Open the website')),
          TextButton(onPressed: api.signOut, child: const Text('Log out')),
        ]),
      ),
    );
  }
}
