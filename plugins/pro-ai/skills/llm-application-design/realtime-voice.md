# Streaming and realtime voice

## Streaming text

- Stream tokens to the screen for any answer a person waits for.
- Do not execute tool calls or act on partial output.
  Parse structured output only when the stream is complete, or use a provider feature that streams valid partial objects and handle the final validation in code.
- Show a clear state for a cancelled or failed stream.
- Let the user stop generation. Stop the upstream call so cost stops too.

## Voice architecture choices

Two common shapes.
Check each provider's current documentation, because speech-to-speech models and APIs change quickly.

1. A pipeline: speech-to-text, then a language model, then text-to-speech.
   Each stage can be swapped and inspected.
   Latency adds up across stages.
2. A speech-to-speech model that takes audio and returns audio.
   Fewer hops and often lower latency.
   Less visibility into the middle, so transcripts and logging need their own design.

Choose with a measured test on real calls, not by reading a feature list.

## Latency budget

Write a budget per stage and measure each one.
The target is UNSET until the product owner gives it.
A starting list of stages to measure:

| Stage | What to record |
|---|---|
| Audio capture and network to the server | p50 and p95 |
| End-of-turn detection | time from last speech to decision |
| Speech-to-text final result | time after end of turn |
| Model time to first token | at production prompt size |
| Text-to-speech time to first audio | after first sentence |
| Network back and playback start | p50 and p95 |

Techniques that usually help, to be confirmed by measurement: stream the model output into text-to-speech sentence by sentence, keep the prompt short, keep tool calls off the hot path or say a brief filler line while they run and reuse open connections.

## Turn detection and barge-in

- Turn detection decides when the caller has finished.
  Silence length alone cuts off slow speakers and waits too long for fast ones.
  Test with accents, background noise, long pauses and short answers such as "yes".
- Barge-in lets the caller interrupt.
  On interruption, stop playback at once, cancel the running model and speech calls and record how much of the reply was actually heard, so the next turn reflects it.
- Handle echo from the speaker back into the microphone, especially on speakerphone.

## Transcripts, consent and retention

- Tell callers they are talking to an automated system and that audio may be recorded or transcribed.
  Recording and consent law varies by place, so do not state a legal conclusion and send the question to legal review.
- Decide whether to keep audio, transcripts or neither, for how long and who can read them.
- Redact personal data in transcripts before they reach logs or analytics.
- Provide a human handoff path and a way to opt out.

## Failure behaviour

- Provider timeout: say so in plain words and offer a retry or a person.
- Low speech-to-text confidence on a name, number or address: read it back before acting.
- Side effects spoken on a phone call, such as a payment or a booking, need an explicit spoken confirmation, with the details read back.

## Difficult case

A phone ordering assistant handles orders well in tests and mishears street names in real calls.
Fix: confirm each address by spelling or reading it back, validate against a postal lookup in code and keep a labelled sample of real calls as the eval set.
Measure word error on names and addresses separately from overall word error.
