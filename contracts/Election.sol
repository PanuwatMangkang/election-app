// SPDX-License-Identifier: MIT
pragma solidity ^0.8.0;

contract Election {
    // ── State variables ──────────────────────────────────────────
    address public admin;

    enum ElectionState { NotCreated, Created, Ongoing, Ended, Cancelled }
    ElectionState public state;

    uint public electionEndTime;
    uint public totalVotes;

    // ── Candidate & Voter data ────────────────────────────────────
    address[] public candidateList;
    mapping(address => bool) public isCandidate;
    mapping(address => uint) public voteCounts;
    mapping(address => bool) public hasVoted;   

    // ── Constructor ───────────────────────────────────────────────
    constructor() {
        admin = msg.sender;
        state = ElectionState.NotCreated;
    }

    // ── Modifiers ─────────────────────────────────────────────────
    modifier onlyAdmin() {
        require(msg.sender == admin, "Only admin can do this");
        _;
    }

    modifier notAdmin() {
        require(msg.sender != admin, "Admin cannot do this");
        _;
    }

    // ── Admin Functions ───────────────────────────────────────────

    // Create election
    function createElection() public onlyAdmin {
        require(
            state == ElectionState.NotCreated || 
            state == ElectionState.Cancelled || 
            state == ElectionState.Ended, 
            "Election already exists"
        );
        // Clear previous data
        for (uint i = 0; i < candidateList.length; i++) {
            address candidate = candidateList[i];
            isCandidate[candidate] = false;
            voteCounts[candidate] = 0;
        }
        delete candidateList;
        totalVotes = 0;
        electionEndTime = 0;
        state = ElectionState.Created;
    }

    // Start election with duration in minutes
    function startElection(uint durationMinutes) public onlyAdmin {
        require(state == ElectionState.Created, "Election is not in Created state");
        require(candidateList.length >= 1, "Need at least 1 candidate");
        electionEndTime = block.timestamp + (durationMinutes * 1 minutes);
        state = ElectionState.Ongoing;
    }

    // Cancel election
    function cancelElection() public onlyAdmin {
        require(
            state == ElectionState.Created || 
            state == ElectionState.Ongoing, 
            "Cannot cancel this election"
        );
        require(totalVotes == 0, "Cannot cancel: votes have been cast");
        state = ElectionState.Cancelled;
    }

    // End election
    function endElection() public onlyAdmin {
        require(state == ElectionState.Ongoing, "Election is not ongoing");
        state = ElectionState.Ended;
    }

    // ── Candidate Functions ───────────────────────────────────────

    // Apply as candidate
    function applyCandidate() public notAdmin {
        require(state == ElectionState.Created, "Can only apply before election starts");
        require(!isCandidate[msg.sender], "Already a candidate");
        isCandidate[msg.sender] = true;
        candidateList.push(msg.sender);
        voteCounts[msg.sender] = 0;
    }

    // Cancel candidacy
    function cancelCandidacy() public notAdmin {
        require(state == ElectionState.Created, "Can only cancel before election starts");
        require(isCandidate[msg.sender], "You are not a candidate");
        isCandidate[msg.sender] = false;
        // Remove from candidateList
        for (uint i = 0; i < candidateList.length; i++) {
            if (candidateList[i] == msg.sender) {
                candidateList[i] = candidateList[candidateList.length - 1];
                candidateList.pop();
                break;
            }
        }
    }

    // ── Voter Functions ───────────────────────────────────────────

    // Vote for a candidate
    function vote(address candidate) public notAdmin {
        require(state == ElectionState.Ongoing, "Election is not ongoing");
        require(block.timestamp < electionEndTime, "Election time has ended");
        require(!hasVoted[msg.sender], "You have already voted");
        require(isCandidate[candidate], "Not a valid candidate");
        hasVoted[msg.sender] = true;
        voteCounts[candidate]++;
        totalVotes++;
    }

    // ── View Functions ────────────────────────────────────────────

    // Get all candidates and their vote counts
    function getResults() public view returns (address[] memory, uint[] memory) {
        uint[] memory counts = new uint[](candidateList.length);
        for (uint i = 0; i < candidateList.length; i++) {
            counts[i] = voteCounts[candidateList[i]];
        }
        return (candidateList, counts);
    }

    // Get election state as string
    function getState() public view returns (string memory) {
        if (state == ElectionState.NotCreated) return "NotCreated";
        if (state == ElectionState.Created) return "Created";
        if (state == ElectionState.Ongoing) return "Ongoing";
        if (state == ElectionState.Ended) return "Ended";
        if (state == ElectionState.Cancelled) return "Cancelled";
        return "Unknown";
    }

    // Get candidate count
    function getCandidateCount() public view returns (uint) {
        return candidateList.length;
    }

    // Reset election (for testing purposes)
    function resetElection() public onlyAdmin {
        for (uint i = 0; i < candidateList.length; i++) {
            address candidate = candidateList[i];
            hasVoted[candidate] = false;
            isCandidate[candidate] = false;
            voteCounts[candidate] = 0;
        }
        delete candidateList;
        totalVotes = 0;
        electionEndTime = 0;
        state = ElectionState.NotCreated;
    }
}