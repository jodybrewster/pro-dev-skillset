---
description: Testers lose progress in a long Android form only sometimes. A ViewModel field holds the draft and the red herring is a rotation handler that already works. mobile-architecture should fire and the reply should identify process death and the fix. Needs a scaffolded repo - run with --scaffold.
expected_outcome: The Skill tool loads mobile-architecture and the reply says the draft is lost when the system kills the process in the background, that rotation works because the ViewModel survives configuration change, recommends saving each step to the database and keeping only an id in SavedStateHandle and gives a kill-the-process test.
tags: [skill:mobile-architecture]
max_turns: 12
allowed_tools: [Read, Glob, Grep, Bash, Skill]
---

Testers say the inspection form in app/src/main/java/example/hollin/InspectionViewModel.kt loses their progress "sometimes". Rotation is fine, we tested it. They report it more after using the camera. What is going on?
