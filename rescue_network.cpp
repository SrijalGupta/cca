#include <iostream>
#include <vector>
#include <string>
using namespace std;

// Core linked-list structures adapted from the source code in the report.
struct Node {
    int unitID;
    bool isActive;
    Node* next;
    Node* relayNext;
};

struct Network {
    Node* head;
    Node* relayHead;
    bool relayCurrent;
    Network() : head(nullptr), relayHead(nullptr), relayCurrent(false) {}
};

Node* createNode(int id, bool active) {
    Node* p = new Node;
    p->unitID = id; p->isActive = active;
    p->next = nullptr; p->relayNext = nullptr;
    return p;
}

Node* searchUnit(Network& net, int id) {
    for (Node* p = net.head; p != nullptr; p = p->next)
        if (p->unitID == id) return p;
    return nullptr;
}

void addRescueUnit(Network& net, int id) {
    if (id <= 0 || searchUnit(net, id)) return;
    Node* n = createNode(id, true);
    if (!net.head) net.head = n;
    else { Node* p = net.head; while (p->next) p = p->next; p->next = n; }
    net.relayCurrent = false;
}

string simulateFailure(Network& net, int id) {
    Node* p = searchUnit(net, id);
    if (!p) return "Rescue unit not found.";
    if (!p->isActive) return "Unit has already failed.";
    p->isActive = false; net.relayCurrent = false;
    return "Failure detected at Rescue Unit " + to_string(id) + ".";
}

void rebuildRelayPath(Network& net);

string recoverFailedUnit(Network& net, int id) {
    Node* p = searchUnit(net, id);
    if (!p) return "Rescue unit not found.";
    if (p->isActive) return "Unit is already active.";
    p->isActive = true;
    rebuildRelayPath(net);
    return "Rescue Unit " + to_string(id) + " recovered successfully.";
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

void freeMemory(Network& net) {
    Node* p = net.head;
    while (p) { Node* next = p->next; delete p; p = next; }
    net.head = nullptr; net.relayHead = nullptr; net.relayCurrent = false;
}

void printIds(const vector<int>& ids) {
    cout << "[";
    for (size_t i=0; i<ids.size(); ++i) { if (i) cout << ","; cout << ids[i]; }
    cout << "]";
}

int main() {
    // Input protocol: action id count, followed by count pairs: unitID isActive(0/1).
    string action; int target, count;
    if (!(cin >> action >> target >> count)) return 1;
    Network net;
    for (int i=0; i<count; ++i) { int id, active; cin >> id >> active; Node* n=createNode(id, active != 0); if (!net.head) net.head=n; else { Node* p=net.head; while(p->next) p=p->next; p->next=n; } }

    string message = "Network state loaded.";
    if (action == "add") {
        if (target <= 0) message = "Enter a positive unit ID.";
        else if (searchUnit(net,target)) message = "Duplicate unit ID. Addition rejected.";
        else { addRescueUnit(net,target); message = "Rescue Unit " + to_string(target) + " added successfully."; }
    } else if (action == "fail") message = simulateFailure(net,target);
    else if (action == "recover") message = recoverFailedUnit(net,target);
    else if (action == "restore") { rebuildRelayPath(net); message = net.relayHead ? "Communication restored successfully." : "No active rescue units available."; }
    else if (action == "init") { rebuildRelayPath(net); }

    vector<int> original, relay;
    int active=0, failed=0, broken=0, bypass=0;
    for (Node* p=net.head; p; p=p->next) { original.push_back(p->unitID); if(p->isActive) active++; else failed++; }
    for (Node* p=net.head; p && p->next; p=p->next) if(!p->isActive || !p->next->isActive) broken++;
    if (net.relayCurrent) for (Node* p=net.relayHead; p; p=p->relayNext) { relay.push_back(p->unitID); if(p->relayNext && p->relayNext != p->next) bypass++; }

    cout << "{\"message\":\"" << message << "\",\"units\":[";
    Node* p=net.head; bool first=true;
    while(p) { if(!first) cout << ","; first=false; cout << "{\"id\":" << p->unitID << ",\"active\":" << (p->isActive?"true":"false") << "}"; p=p->next; }
    cout << "],\"originalPath\":"; printIds(original);
    cout << ",\"relayPath\":"; printIds(relay);
    cout << ",\"relayCurrent\":" << (net.relayCurrent?"true":"false")
         << ",\"total\":" << original.size() << ",\"active\":" << active
         << ",\"failed\":" << failed << ",\"broken\":" << broken
         << ",\"operationalConnections\":" << (net.relayCurrent && active>0 ? active-1 : 0)
         << ",\"bypass\":" << bypass << "}";
    freeMemory(net);
    return 0;
}
