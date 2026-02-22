import 'package:flutter/material.dart';
import 'package:flutter/rendering.dart';
import 'matcher.dart';
import 'conversational.dart';
import 'verb_map.dart';

class VoiceKit {
  static final VoiceKit instance = VoiceKit._internal();
  VoiceKit._internal();

  final List<VoiceAction> _manualActions = [];
  Matcher? _matcher;
  SlotFiller? _slotFiller;

  /// Call this in your main() or App's initState
  void init() {
    _refresh();
  }

  /// Manually register a custom action (e.g. for a slider)
  void registerAction(VoiceAction action) {
    _manualActions.add(action);
    _refresh();
  }

  void _refresh() {
    final allActions = [..._manualActions, ..._scanSemantics()];
    _matcher = Matcher(allActions);
    _slotFiller = SlotFiller(_matcher!);
  }

  /// The "Magic" Scanner: Walks the Flutter Semantics Tree
  List<VoiceAction> _scanSemantics() {
    final actions = <VoiceAction>[];
    final pipelineOwner = RendererBinding.instance.pipelineOwner;
    final semanticsOwner = pipelineOwner.semanticsOwner;

    if (semanticsOwner == null) return [];

    void walk(SemanticsNode node) {
      final config = node.getSemanticsData();
      
      // If it's a button or has a click action and a label
      if (config.hasAction(SemanticsAction.tap) && config.label.isNotEmpty) {
        actions.add(VoiceAction(
          id: config.label.toLowerCase().replaceAll(' ', '-'),
          label: config.label,
          verbs: inferVerbs(config.label),
          objects: [config.label.toLowerCase()],
          handler: (_) => node.sendNamespacedAction(SemanticsAction.tap.index),
        ));
      }
      
      node.visitChildren((child) {
        walk(child);
        return true;
      });
    }

    final root = semanticsOwner.rootSemanticsNode;
    if (root != null) walk(root);
    
    return actions;
  }

  /// Process voice/text input
  void process(String input, Function(SlotResult) onReply) {
    if (_slotFiller == null) return;
    _slotFiller!.handle(input, onReply);
  }
}

/// A simple Floating Chat Widget for Flutter
class VoiceKitWidget extends StatefulWidget {
  @override
  _VoiceKitWidgetState createState() => _VoiceKitWidgetState();
}

class _VoiceKitWidgetState extends State<VoiceKitWidget> {
  final List<String> _messages = ["Hi! I'm VoiceKit. How can I help?"];
  final TextEditingController _controller = TextEditingController();

  void _handleInput(String input) {
    setState(() => _messages.add("You: $input"));
    VoiceKit.instance.process(input, (reply) {
      setState(() => _messages.add("Bot: ${reply.text}"));
    });
    _controller.clear();
  }

  @override
  Widget build(BuildContext context) {
    return Positioned(
      bottom: 20,
      right: 20,
      child: FloatingActionButton(
        child: Icon(Icons.mic),
        onPressed: () {
          // Show a simple bottom sheet or dialog
          showModalBottomSheet(
            context: context,
            builder: (ctx) => Column(
              children: [
                Expanded(child: ListView(children: _messages.map((m) => ListTile(title: Text(m))).toList())),
                Padding(
                  padding: const EdgeInsets.all(8.0),
                  child: TextField(
                    controller: _controller,
                    onSubmitted: _handleInput,
                    decoration: InputDecoration(hintText: "Say 'start timer'"),
                  ),
                )
              ],
            ),
          );
        },
      ),
    );
  }
}
