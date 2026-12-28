---
description: The user asks for an accessibility check of a SwiftUI row. ios-swiftui should fire and the reply should name the icon-only buttons with no accessibility labels and the fixed font size. Needs a scaffolded repo - run with --scaffold.
expected_outcome: The Skill tool loads ios-swiftui and the reply reports the three unlabeled icon buttons in DeliveryRow.swift, the fixed font size that ignores Dynamic Type and gives accessibilityLabel and text style fixes.
tags: [skill:ios-swiftui]
max_turns: 12
allowed_tools: [Read, Glob, Grep, Bash, Skill]
---

Can you check Sources/Courier/DeliveryRow.swift for VoiceOver and Dynamic Type problems before we submit to TestFlight?
