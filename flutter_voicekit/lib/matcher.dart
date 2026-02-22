import 'entities.dart';
import 'verb_map.dart';

class VoiceAction {
  final String id;
  final String label;
  final List<String> verbs;
  final List<String> objects;
  final Function(Map<String, String>) handler;

  VoiceAction({
    required this.id,
    required this.label,
    required this.verbs,
    required this.objects,
    required this.handler,
  });
}

class MatchResult {
  final VoiceAction action;
  final double confidence;
  final Map<String, String> entities;
  final String method;

  MatchResult({
    required this.action,
    required this.confidence,
    required this.entities,
    required this.method,
  });
}

class Matcher {
  final List<VoiceAction> actions;
  final Set<String> stopWords = {
    'a', 'the', 'for', 'and', 'my', 'is', 'it', 'to', 'i', 'please', 'can', 'you', 'me', 'in', 'on', 'at', 'of'
  };

  Matcher(this.actions);

  MatchResult? match(String input) {
    if (actions.isEmpty) return null;

    final lower = input.toLowerCase().trim();
    final words = lower.split(RegExp(r'\s+')).where((w) => w.length > 1 && !stopWords.contains(w)).toList();
    final entities = extractEntities(lower);

    // Layer 1: Exact Match
    for (final action in actions) {
      if (action.label.toLowerCase() == lower || action.id.replaceAll('-', ' ') == lower) {
        return MatchResult(action: action, confidence: 1.0, entities: entities, method: 'exact');
      }
    }

    // Layer 2: Fuzzy Weighted Scan
    MatchResult? bestFuzzy;
    double highestScore = 0;

    for (final action in actions) {
      double score = 0;
      
      // Verb match (weight 2.0)
      bool verbHit = action.verbs.any((v) => words.contains(v.toLowerCase()));
      if (verbHit) score += 2.0;

      // Object match (weight 1.0)
      bool objHit = action.objects.any((o) => words.any((w) => o.toLowerCase().contains(w)));
      if (objHit) score += 1.0;

      if (score > highestScore) {
        highestScore = score;
        bestFuzzy = MatchResult(
          action: action, 
          confidence: (score / 3.0).clamp(0.0, 1.0), 
          entities: entities, 
          method: 'fuzzy'
        );
      }
    }

    if (bestFuzzy != null && bestFuzzy.confidence >= 0.4) return bestFuzzy;

    return null;
  }
}
