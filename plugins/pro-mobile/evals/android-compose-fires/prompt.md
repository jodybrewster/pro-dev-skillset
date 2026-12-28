---
description: The user asks why an Android screen freezes. android-compose should fire and the reply should name the network call on the main thread in OrdersViewModel. Needs a scaffolded repo - run with --scaffold.
expected_outcome: The Skill tool loads android-compose and the reply reports the blocking URL.readText call on the main thread and the load() call inside the composable, with a viewModelScope and Dispatchers.IO or repository fix and state hoisting.
tags: [skill:android-compose]
max_turns: 12
allowed_tools: [Read, Glob, Grep, Bash, Skill]
---

The orders screen in app/src/main/java/example/larkspur/orders freezes when it opens and sometimes crashes. Can you find out why?
