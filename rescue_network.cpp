#include <iostream>
#include <vector>
#include <string>
using namespace std;

// Original deployment order is a singly linked list. relayNext is a second
// singly linked view containing only active units after a path rebuild.
struct Node { int unitID; bool isActive; Node* next; Node* relayNext; };
struct Network {
    Node* head = nullptr;
    Node* relayHead = nullptr;
    bool relayCurrent = false;
};

Node* createNode(int id, bool active) { return new Node{id, active, nullptr, nullptr}; }
Node* searchUnit(Network& net, int id) {
    for (Node* p = net.head; p; p = p->next) if (p->unitID == id) return p;
    return nullptr;
}
bool addRescueUnit(Network& net, int id) {
    if (id <= 0 || searchUnit(net, id)) return false;
    Node* node = createNode(id, true);
    if (!net.head) net.head = node;
    else { Node* p = net.head; while (p->next) p = p->next; p->next = node; }
    net.relayCurrent = false;
    return true;
}
bool insertRescueUnit(Network& net, int id, int position) {
    if (id <= 0 || searchUnit(net, id) || position < 1) return false;
    Node* node = createNode(id, true);
    if (position == 1) { node->next = net.head; net.head = node; }
    else {
        Node* previous = net.head;
        for (int index = 1; previous && index < position - 1; ++index) previous = previous->next;
        if (!previous) { delete node; return false; }
        node->next = previous->next; previous->next = node;
    }
    net.relayCurrent = false;
    return true;
}
bool deleteRescueUnit(Network& net, int id) {
    Node* previous = nullptr;
    Node* current = net.head;
    while (current && current->unitID != id) { previous = current; current = current->next; }
    if (!current) return false;
    // Remove every relay reference before freeing a node that could be in the
    // operational chain. This keeps the secondary linked view free of dangling pointers.
    for (Node* p = net.head; p; p = p->next) p->relayNext = nullptr;
    if (previous) previous->next = current->next; else net.head = current->next;
    delete current;
    net.relayHead = nullptr;
    net.relayCurrent = false;
    return true;
}
string simulateFailure(Network& net, int id) {
    Node* p = searchUnit(net, id);
    if (!p) return "Rescue unit not found.";
    if (!p->isActive) return "Unit has already failed.";
    p->isActive = false; net.relayCurrent = false;
    return "Failure detected at Rescue Unit " + to_string(id) + ".";
}
void rebuildRelayPath(Network& net) {
    net.relayHead = nullptr;
    Node* lastActive = nullptr;
    for (Node* cur = net.head; cur; cur = cur->next) {
        cur->relayNext = nullptr;
        if (cur->isActive) {
            if (!net.relayHead) net.relayHead = cur;
            else lastActive->relayNext = cur;
            lastActive = cur;
        }
    }
    net.relayCurrent = true;
}
string recoverFailedUnit(Network& net, int id) {
    Node* p = searchUnit(net, id);
    if (!p) return "Rescue unit not found.";
    if (p->isActive) return "Unit is already active.";
    p->isActive = true; rebuildRelayPath(net);
    return "Rescue Unit " + to_string(id) + " recovered successfully.";
}
void freeMemory(Network& net) {
    Node* p = net.head;
    while (p) { Node* next = p->next; delete p; p = next; }
    net.head = nullptr; net.relayHead = nullptr; net.relayCurrent = false;
}

int main() {
    string action;
    long long rawTarget = 0, rawPosition = 0;
    int count = 0;
    if (!(cin >> action >> rawTarget >> rawPosition >> count) || count < 0 || count > 10000) return 1;
    const bool targetOutOfRange = rawTarget < 0 || rawTarget > 2147483647LL;
    const bool positionOutOfRange = rawPosition < 0 || rawPosition > 2147483647LL;
    const int target = targetOutOfRange ? 0 : static_cast<int>(rawTarget);
    const int position = positionOutOfRange ? 0 : static_cast<int>(rawPosition);
    Network net;
    for (int i = 0; i < count; ++i) {
        int id, active;
        if (!(cin >> id >> active) || id <= 0 || searchUnit(net, id)) { freeMemory(net); return 2; }
        Node* n = createNode(id, active != 0);
        if (!net.head) net.head = n;
        else { Node* p = net.head; while (p->next) p = p->next; p->next = n; }
    }

    string message = "Network state loaded.";
    bool found = false, foundActive = false;
    if (action == "init") { rebuildRelayPath(net); message = "Network ready."; }
    else if (action == "add") {
        if (targetOutOfRange) message = "Unit ID exceeds the supported range.";
        else if (target <= 0) message = "Enter a positive unit ID.";
        else if (searchUnit(net, target)) message = "Duplicate unit ID. Addition rejected.";
        else if (addRescueUnit(net, target)) message = "Rescue Unit " + to_string(target) + " added successfully.";
    } else if (action == "insert") {
        if (targetOutOfRange) message = "Unit ID exceeds the supported range.";
        else if (target <= 0) message = "Enter a positive unit ID.";
        else if (searchUnit(net, target)) message = "Duplicate unit ID. Insertion rejected.";
        else if (positionOutOfRange || position < 1 || position > count + 1) message = "Position must be between 1 and " + to_string(count + 1) + ".";
        else if (insertRescueUnit(net, target, position)) message = "Rescue Unit " + to_string(target) + " inserted at position " + to_string(position) + ".";
    } else if (action == "delete") {
        if (deleteRescueUnit(net, target)) message = "Rescue Unit " + to_string(target) + " deleted.";
        else message = "Rescue unit not found.";
    } else if (action == "search") {
        Node* p = searchUnit(net, target); found = p != nullptr; foundActive = p && p->isActive;
        message = found ? "Rescue Unit " + to_string(target) + " found." : "Rescue unit not found.";
    } else if (action == "fail") message = simulateFailure(net, target);
    else if (action == "recover") message = recoverFailedUnit(net, target);
    else if (action == "restore") {
        rebuildRelayPath(net);
        message = net.relayHead ? "Communication restored successfully." : "No active rescue units available.";
    }

    vector<int> original, relay;
    int active = 0, failed = 0, broken = 0, bypass = 0;
    for (Node* p = net.head; p; p = p->next) {
        original.push_back(p->unitID);
        if (p->isActive) ++active; else ++failed;
        if (p->next && (!p->isActive || !p->next->isActive)) ++broken;
    }
    if (net.relayCurrent) {
        for (Node* p = net.relayHead; p; p = p->relayNext) {
            relay.push_back(p->unitID);
            if (p->relayNext && p->relayNext != p->next) ++bypass;
        }
    }
    cout << "{\"message\":\"" << message << "\",\"found\":" << (found ? "true" : "false")
         << ",\"foundActive\":" << (foundActive ? "true" : "false") << ",\"units\":[";
    bool first = true;
    for (Node* p = net.head; p; p = p->next) {
        if (!first) cout << ',';
        first = false;
        cout << "{\"id\":" << p->unitID << ",\"active\":" << (p->isActive ? "true" : "false") << '}';
    }
    cout << "],\"originalPath\":[";
    for (size_t i = 0; i < original.size(); ++i) { if (i) cout << ','; cout << original[i]; }
    cout << "],\"relayPath\":[";
    for (size_t i = 0; i < relay.size(); ++i) { if (i) cout << ','; cout << relay[i]; }
    cout << "],\"relayCurrent\":" << (net.relayCurrent ? "true" : "false")
         << ",\"total\":" << original.size() << ",\"active\":" << active
         << ",\"failed\":" << failed << ",\"broken\":" << broken
         << ",\"bypass\":" << bypass << ",\"recoveryPercent\":"
         << (original.empty() ? 100 : active * 100 / static_cast<int>(original.size())) << '}';
    freeMemory(net);
    return 0;
}
