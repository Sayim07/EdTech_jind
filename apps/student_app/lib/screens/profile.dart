// Profile and account: details, devices, orders, saved lessons, papers, policies, delete.
import 'package:flutter/material.dart';

import '../core/api.dart';
import '../core/ui.dart';
import 'explore.dart';
import 'progress.dart';

class ProfileScreen extends StatelessWidget {
  const ProfileScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final me = api.me!;
    Widget item(IconData icon, String label, VoidCallback onTap) => Row2(leading: Icon(icon, color: primary), title: label, onTap: onTap);
    return Scaffold(
      appBar: AppBar(title: const Text('Profile')),
      body: PageList(children: [
        Row2(
          leading: CircleAvatar(backgroundColor: primary, foregroundColor: Colors.white, child: Text((me.name.isEmpty ? me.email : me.name)[0].toUpperCase())),
          title: me.name.isEmpty ? 'Add your name' : me.name,
          subtitle: me.email,
          onTap: () => open(context, const EditProfileScreen()),
        ),
        const Heading('Study'),
        item(Icons.insights_outlined, 'My progress and certificates', () => open(context, const ProgressScreen())),
        item(Icons.bookmark_outline, 'Saved lessons', () => open(context, const SavedScreen())),
        item(Icons.description_outlined, 'Previous-year papers', () => open(context, const PapersScreen())),
        const Heading('Account'),
        item(Icons.receipt_long_outlined, 'Orders and invoices', () => open(context, const OrdersScreen())),
        item(Icons.devices_outlined, 'Signed-in devices', () => open(context, const DevicesScreen())),
        if (me.refCode != null) Row2(leading: const Icon(Icons.card_giftcard_outlined, color: primary), title: 'Your referral code', subtitle: me.refCode),
        const Heading('Help'),
        item(Icons.call_outlined, 'Contact the institute', () => openLink(context, '$siteUrl/grievance')),
        item(Icons.privacy_tip_outlined, 'Privacy policy', () => openLink(context, '$siteUrl/privacy')),
        item(Icons.gavel_outlined, 'Terms', () => openLink(context, '$siteUrl/terms')),
        item(Icons.currency_rupee, 'Refunds', () => openLink(context, '$siteUrl/refund-policy')),
        const SizedBox(height: 12),
        OutlinedButton.icon(onPressed: api.signOut, icon: const Icon(Icons.logout), label: const Text('Log out')),
        TextButton(onPressed: () => _delete(context), child: const Text('Delete my account', style: TextStyle(color: brand))),
      ]),
    );
  }

  Future<void> _delete(BuildContext context) async {
    var password = '';
    final yes = await showDialog<bool>(
      context: context,
      builder: (context) => AlertDialog(
        title: const Text('Delete your account?'),
        content: Column(mainAxisSize: MainAxisSize.min, children: [
          const Text('Your profile, progress, results and purchased access are removed. This cannot be undone.'),
          const SizedBox(height: 12),
          TextField(obscureText: true, onChanged: (v) => password = v, decoration: const InputDecoration(labelText: 'Password')),
        ]),
        actions: [
          TextButton(onPressed: () => Navigator.pop(context, false), child: const Text('Keep it')),
          FilledButton(style: FilledButton.styleFrom(backgroundColor: brand), onPressed: () => Navigator.pop(context, true), child: const Text('Delete')),
        ],
      ),
    );
    if (yes == true && context.mounted) await attempt(context, () => api.deleteAccount(password));
  }
}

class EditProfileScreen extends StatefulWidget {
  const EditProfileScreen({super.key});
  @override
  State<EditProfileScreen> createState() => _EditProfileScreenState();
}

class _EditProfileScreenState extends State<EditProfileScreen> {
  final _name = TextEditingController(text: api.me!.name);
  final _phone = TextEditingController();
  final _city = TextEditingController();

  @override
  void initState() {
    super.initState();
    api.getDoc('users/${api.me!.id}').then((p) {
      _phone.text = p?['phone'] as String? ?? '';
      _city.text = p?['city'] as String? ?? '';
    }).ignore();
  }

  @override
  void dispose() {
    _name.dispose();
    _phone.dispose();
    _city.dispose();
    super.dispose();
  }

  Future<void> _save() async {
    final ok = await attempt(context, () async {
      await api.post('/auth/account', {'displayName': _name.text.trim()});
      await api.setDoc('users/${api.me!.id}', {'name': _name.text.trim(), 'phone': _phone.text.trim(), 'city': _city.text.trim()}, merge: true);
      await api.refreshMe();
    });
    if (ok && mounted) {
      toast(context, 'Saved.');
      Navigator.pop(context);
    }
  }

  @override
  Widget build(BuildContext context) => Scaffold(
        appBar: AppBar(title: const Text('Your details')),
        body: PageList(children: [
          TextField(controller: _name, decoration: const InputDecoration(labelText: 'Full name')),
          const SizedBox(height: 12),
          TextField(controller: _phone, keyboardType: TextInputType.phone, decoration: const InputDecoration(labelText: 'Phone')),
          const SizedBox(height: 12),
          TextField(controller: _city, decoration: const InputDecoration(labelText: 'City')),
          const SizedBox(height: 16),
          FilledButton(onPressed: _save, child: const Text('Save')),
        ]),
      );
}

class DevicesScreen extends StatelessWidget {
  const DevicesScreen({super.key});
  @override
  Widget build(BuildContext context) => Scaffold(
        appBar: AppBar(title: const Text('Signed-in devices')),
        body: Load(
          future: api.devices,
          builder: (context, devices, reload) => PageList(children: [
            for (final d in devices)
              Row2(
                title: '${d['device'] ?? 'Device'}${d['current'] == true ? ' (this one)' : ''}',
                subtitle: 'Since ${date(d['since'])}',
                trailing: d['current'] == true
                    ? null
                    : TextButton(
                        onPressed: () => attempt(context, () async {
                          await api.post('/auth/sessions/end', {'id': d['id']});
                          await reload();
                        }),
                        child: const Text('Sign out'),
                      ),
              ),
          ]),
        ),
      );
}

class OrdersScreen extends StatelessWidget {
  const OrdersScreen({super.key});
  @override
  Widget build(BuildContext context) => Scaffold(
        appBar: AppBar(title: const Text('Orders')),
        body: Load(
          future: () async => (await api.query('orders', where: [['userId', '==', api.me!.id]]))
            ..sort((a, b) => ((b['createdAt'] as num?) ?? 0).compareTo((a['createdAt'] as num?) ?? 0)),
          builder: (context, orders, reload) => PageList(children: [
            if (orders.isEmpty) const Empty('No orders yet.'),
            for (final o in orders)
              Row2(
                title: ((o['items'] as List?) ?? []).map((i) => (i as Map)['title']).join(', '),
                subtitle: '${money(o['amount'])} · ${o['status']} · ${date(o['createdAt'])}',
                onTap: o['status'] == 'paid' && o['invoiceNo'] != null ? () => openLink(context, '$siteUrl/student/invoice/${o['id']}') : null,
              ),
          ]),
        ),
      );
}

class SavedScreen extends StatelessWidget {
  const SavedScreen({super.key});
  @override
  Widget build(BuildContext context) => Scaffold(
        appBar: AppBar(title: const Text('Saved lessons')),
        body: Load(
          future: () async => (await api.query('notes', where: [['userId', '==', api.me!.id]])).where((n) => n['bookmarked'] == true).toList(),
          builder: (context, notes, reload) => PageList(children: [
            if (notes.isEmpty) const Empty('Tap the bookmark under a lesson to keep it here.'),
            for (final n in notes)
              Row2(title: '${n['lessonTitle']}', subtitle: '${n['courseTitle']}', onTap: () => open(context, CourseScreen('${n['courseId']}'))),
          ]),
        ),
      );
}

class PapersScreen extends StatelessWidget {
  const PapersScreen({super.key});
  @override
  Widget build(BuildContext context) => Scaffold(
        appBar: AppBar(title: const Text('Previous-year papers')),
        body: Load(
          future: () => api.query('papers', where: [['status', '==', 'published']]),
          builder: (context, papers, reload) => PageList(children: [
            if (papers.isEmpty) const Empty('No papers have been added yet.'),
            for (final p in papers)
              Row2(
                leading: const Icon(Icons.picture_as_pdf_outlined, color: primary),
                title: '${p['title']}',
                subtitle: '${p['year']} · ${p['exam']}',
                onTap: () => attempt(context, () async {
                  final url = await api.fileUrl('${p['filePath']}');
                  if (context.mounted) await openLink(context, url);
                }),
              ),
          ]),
        ),
      );
}
