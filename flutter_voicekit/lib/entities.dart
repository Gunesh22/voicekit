final Map<String, RegExp> entityPatterns = {
  'duration': RegExp(r'(\d+)\s*(s|sec|second|seconds|min|minute|minutes|hr|hour|hours)s?', caseSensitive: false),
  'number': RegExp(r'\b(\d+(\.\d+)?)\b'),
  'color': RegExp(r'(red|blue|green|black|white|yellow|purple|orange|pink|gray|grey|#[0-9a-f]{3,6})', caseSensitive: false),
  'toggle': RegExp(r'\b(on|off|enable|disable|show|hide)\b', caseSensitive: false),
};

Map<String, String> extractEntities(String input) {
  final found = <String, String>{};
  entityPatterns.forEach((key, regex) {
    final match = regex.firstMatch(input);
    if (match != null) {
      found[key] = match.group(0)!;
    }
  });
  return found;
}
