import 'package:flutter_test/flutter_test.dart';
import 'package:student/core/api.dart';
import 'package:student/core/ui.dart';

void main() {
  // The value Node's pbkdf2 gives, which is what the website and server use
  test('the app derives the same login key as the website', () {
    expect(
      derivePasswordKey((email: ' Student@CIMindia.test ', password: 'Student@12345')),
      'acbb555fc9c5f60ad12d771d284023e6d23e28ccc6e5461460d8cf7e96e924ac',
    );
  });

  test('file addresses are rewritten to the configured site', () {
    expect(Api.resolve('http://localhost:8787/api/files/courses/a/b.pdf?x=1'), '$siteUrl/api/files/courses/a/b.pdf?x=1');
  });

  test('prices and dates read naturally', () {
    expect(money(0), 'Free');
    expect(money(499), '₹499');
    expect(date('2027-03-31'), '31 Mar 2027');
  });
}
