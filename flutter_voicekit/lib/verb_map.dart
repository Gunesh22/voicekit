const Map<String, List<String>> verbMap = {
  // CRUD
  'start': ['begin', 'run', 'go', 'launch', 'activate', 'initiate', 'kick off'],
  'stop': ['pause', 'cancel', 'end', 'halt', 'quit', 'terminate', 'freeze'],
  'reset': ['clear', 'restart', 'wipe', 'refresh', 'restore', 'undo', 'revert'],
  'create': ['add', 'new', 'make', 'build', 'generate', 'insert', 'append'],
  'delete': ['remove', 'trash', 'erase', 'destroy', 'drop', 'eliminate'],
  'edit': ['update', 'modify', 'change', 'rename', 'alter', 'adjust'],
  'save': ['submit', 'send', 'confirm', 'apply', 'store', 'commit', 'keep'],
  'copy': ['duplicate', 'clone', 'replicate'],

  // Navigation
  'go': ['navigate', 'visit', 'jump', 'move', 'take me'],
  'back': ['previous', 'return', 'undo', 'prior'],
  'next': ['forward', 'continue', 'proceed', 'advance'],
  'home': ['main', 'dashboard', 'index', 'start page'],

  // Search
  'search': ['find', 'lookup', 'query', 'filter', 'locate', 'get'],
  'sort': ['order', 'arrange', 'organize'],

  // Display
  'show': ['open', 'display', 'view', 'reveal', 'expand', 'list'],
  'hide': ['close', 'collapse', 'dismiss', 'minimize', 'shut'],
  'toggle': ['switch', 'flip', 'turn'],
};

List<String> inferVerbs(String text, {Map<String, List<String>>? customMap}) {
  final lower = text.toLowerCase();
  final merged = {...verbMap, ...?customMap};
  final found = <String>{};

  merged.forEach((root, synonyms) {
    final allForms = [root, ...synonyms];
    for (final v in allForms) {
      final regex = RegExp('(^|\\s|-)$v(\\s|-|\$)', caseSensitive: false);
      if (regex.hasMatch(lower)) {
        found.addAll(allForms);
        break;
      }
    }
  });

  if (found.isEmpty && lower.isNotEmpty) {
    found.add(lower.split(' ')[0]);
  }

  return found.toList();
}
