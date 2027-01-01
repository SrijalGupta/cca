RESCUELINK — RESCUE UNIT NETWORK MANAGEMENT SYSTEM

RescueLink is an interactive dashboard backed locally by the C++17 linked-list
engine in rescue_network.cpp. The original deployment order is stored in a
singly linked list through Node::next. The rebuilt operational route uses a
second singly linked view through Node::relayNext.

BUILD AND RUN ON WINDOWS
1. Install Node.js and a C++17 compiler such as MinGW-w64 (g++).
2. Open this folder in VS Code and open its terminal.
3. Run: node server.js
4. Open http://localhost:3000 in a browser.
The local server compiles rescue_network.cpp when its executable is missing or
older than the source file. To compile manually, run:
   g++ -std=c++17 -Wall -Wextra rescue_network.cpp -o rescue_network.exe

FEATURES
- Original and operational network lanes; red dashed original links show breaks,
  while amber operational links show bypasses around failed units.
- Add at the end, insert at a one-based position, search, and delete by ID.
- Simulate failures, recover units, list failed units, and rebuild relay links.
- Live totals, active/failed counts, broken links, bypasses and recovery percent.
- Timestamped newest-first activity history (kept in browser local storage).
- Save network/history to a JSON file with Save network; restore it with Load
  network. Imports validate positive unique IDs and boolean health states.
- Reset demo returns to units 101–105, all active.

C++ DATA STRUCTURES AND FUNCTIONS
- Node stores unitID, isActive, next and relayNext pointers.
- Network owns the original head, operational relayHead and relayCurrent flag.
- createNode allocates a node; searchUnit finds an ID in the original list.
- addRescueUnit appends; insertRescueUnit inserts at a one-based position;
  deleteRescueUnit unlinks and deletes a unit.
- simulateFailure marks a unit unavailable; recoverFailedUnit marks it active
  and rebuilds the route.
- rebuildRelayPath clears stale relayNext pointers and links active units in
  original order. freeMemory deletes every allocated node at process exit.
- main validates the line protocol, performs an operation and returns JSON
  containing units, paths and network statistics.

VERCEL
Vercel runs api/action.mjs as a serverless JavaScript equivalent of the C++
operations because its static/serverless deployment does not launch this local
native executable. The browser Save/Load controls use JSON downloads/uploads,
so file persistence works both locally and on Vercel.

DEMO FLOW
1. Simulate failure for unit 103. Its original connections become broken.
2. Restore communication. The operational path bypasses 103 with an amber link.
3. Recover 103. The rebuilt route includes it again.

This is an educational network simulation, not a real emergency communications
system.
