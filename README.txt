RESCUELINK - C++ CONNECTED WEB DEMO

This version connects the webpage buttons to the C++ linked-list implementation.
The browser does not simulate the linked list in JavaScript. server.js sends each
operation and current unit state to rescue_network.cpp, which performs the operation
using Node, next, relayNext, and Network.

REQUIREMENTS
1. Node.js installed.
2. A C++17 compiler (g++/MinGW) available in PATH.

RUN ON WINDOWS
1. Extract this folder.
2. Open the folder in VS Code.
3. Open Terminal > New Terminal.
4. Run: node server.js
5. Open http://localhost:3000 in Chrome.

The first action compiles rescue_network.cpp automatically using:
g++ -std=c++17 -Wall -Wextra rescue_network.cpp -o rescue_network

DEMO
1. Initial network: 101 -> 102 -> 103 -> 104 -> 105.
2. Click Simulate failure for unit 103.
3. The original list keeps 103, but the relay path becomes outdated.
4. Click Restore communication.
5. The C++ code rebuilds relayNext links, producing 101 -> 102 -> 104 -> 105.
6. Click Recover unit 103; the C++ code marks it active and rebuilds the relay path.

NOTE
This is an educational local simulation, not a real emergency communication system.
The C++ source is adapted from the source-code section of the user's report.
