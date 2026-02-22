import '../lib/verb_map.dart';
import '../lib/matcher.dart';
import '../lib/conversational.dart';
import '../lib/entities.dart';

void main() {
  print('--- VOICEKIT FLUTTER LOGIC TEST ---');

  // 1. Create Mock Actions (Simulating scanned Flutter widgets)
  final actions = [
    VoiceAction(
      id: 'start-timer',
      label: 'Start Timer',
      verbs: inferVerbs('Start Timer'),
      objects: ['timer', 'countdown'],
      handler: (params) => print('[TRIGGER] Start Timer triggered with $params'),
    ),
    VoiceAction(
      id: 'reset-settings',
      label: 'Reset Settings',
      verbs: inferVerbs('Reset Settings'),
      objects: ['settings', 'config'],
      handler: (params) => print('[TRIGGER] Reset Settings triggered'),
    ),
  ];

  final matcher = Matcher(actions);
  final slotFiller = SlotFiller(matcher);

  void send(String input) {
    print('\nUser: "$input"');
    slotFiller.handle(input, (reply) {
      print('Bot: ${reply.text}');
    });
  }

  // --- Test Case 1: Slot Filling ---
  send('begin countdown'); // Should ask for duration

  // --- Test Case 2: Intent Preemption (The "Reset" bug fix) ---
  // Mid-conversation, we say "reset"
  send('reset'); // Should switch from Timer to Reset Settings

  // --- Test Case 3: Entity Extraction ---
  send('start timer for 10 minutes'); // Should execute immediately

  // --- Test Case 4: Cancel Phrases ---
  send('begin countdown');
  send('never mind'); // Should cancel
  
  print('\n--- TEST COMPLETE ---');
}
