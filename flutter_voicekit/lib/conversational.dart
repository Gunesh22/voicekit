import 'dart:async';
import 'matcher.dart';
import 'entities.dart';

class SlotResult {
  final String text;
  final bool waiting;
  final bool matched;

  SlotResult({required this.text, this.waiting = false, this.matched = false});
}

class SlotFiller {
  final Matcher matcher;
  VoiceAction? activeIntent;
  Map<String, String> collectedSlots = {};
  bool isConversing = false;
  Timer? _expiryTimer;

  static const cancelPhrases = {'cancel', 'stop', 'exit', 'never mind', 'no'};

  SlotFiller(this.matcher);

  void handle(String input, Function(SlotResult) reply) {
    final lower = input.toLowerCase().trim();

    if (cancelPhrases.contains(lower)) {
      _reset();
      reply(SlotResult(text: "Cancelled. What else can I help with?"));
      return;
    }

    if (isConversing) {
      final newMatch = matcher.match(input);
      if (newMatch != null && newMatch.confidence > 0.6) {
        _reset();
        reply(SlotResult(text: "Switching to ${newMatch.action.label}..."));
        _startFreshMatch(newMatch, reply);
        return;
      }
      _fillSlot(input, reply);
      return;
    }

    final result = matcher.match(input);
    if (result == null) {
      reply(SlotResult(text: "I didn't catch that. Try again?"));
      return;
    }

    _startFreshMatch(result, reply);
  }

  void _startFreshMatch(MatchResult result, Function(SlotResult) reply) {
    activeIntent = result.action;
    collectedSlots = result.entities;
    _checkSlots(reply);
  }

  void _checkSlots(Function(SlotResult) reply) {
    // For Flutter, we check if duration is missing for "start" actions
    if (activeIntent!.id.contains('start') && !collectedSlots.containsKey('duration')) {
      isConversing = true;
      _startTimer();
      reply(SlotResult(text: "How long should I start it for?", waiting: true, matched: true));
      return;
    }

    _execute(reply);
  }

  void _fillSlot(String input, Function(SlotResult) reply) {
    final ents = extractEntities(input);
    if (ents.isEmpty) {
      reply(SlotResult(text: "I didn't get that. How many minutes?", waiting: true));
      return;
    }
    collectedSlots.addAll(ents);
    isConversing = false;
    _checkSlots(reply);
  }

  void _execute(Function(SlotResult) reply) {
    activeIntent!.handler(collectedSlots);
    reply(SlotResult(text: "Done! Triggered ${activeIntent!.label}", matched: true));
    _reset();
  }

  void _reset() {
    activeIntent = null;
    collectedSlots = {};
    isConversing = false;
    _expiryTimer?.cancel();
  }

  void _startTimer() {
    _expiryTimer?.cancel();
    _expiryTimer = Timer(Duration(seconds: 30), () => _reset());
  }
}
