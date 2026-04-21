// ══════════════════════════════════════════════════
// CONTRACT CONFIGURATION
// ══════════════════════════════════════════════════

// ⚠️ IMPORTANT: Replace this with your deployed contract address
const CONTRACT_ADDRESS = "0x5FbDB2315678afecb367f032d93F642f64180aa3";

// ABI: tells ethers.js what functions exist in our contract
// Copy from artifacts/contracts/Election.sol/Election.json
const ABI = [
  "function createElection() public",
  "function startElection(uint256 durationMinutes) public",
  "function cancelElection() public",
  "function endElection() public",
  "function resetElection() public",
  "function applyCandidate() public",
  "function cancelCandidacy() public",
  "function vote(address candidate) public",
  "function getResults() public view returns (address[], uint256[])",
  "function getState() public view returns (string)",
  "function getCandidateCount() public view returns (uint256)",
  "function admin() public view returns (address)",
  "function isCandidate(address) public view returns (bool)",
  "function hasVoted(address) public view returns (bool)",
  "function candidateList(uint256) public view returns (address)",
  "function totalVotes() public view returns (uint256)",
];

// ══════════════════════════════════════════════════
// GLOBAL VARIABLES
// ══════════════════════════════════════════════════

let provider;    // connects to MetaMask
let signer;      // the current account
let contract;    // our Election contract instance
let adminAddress; // stores admin address
let currentAccount; // stores current connected account

// ══════════════════════════════════════════════════
// INITIALIZATION: runs when page loads
// ══════════════════════════════════════════════════
window.addEventListener("load", async () => {
  if (typeof window.ethereum === "undefined") {
    showMessage("Please install MetaMask!", "error");
    return;
  }
  // Don't auto-connect, wait for user to click connect
  document.getElementById("btn-connect").style.display = "block";
});

//--------------------------||Connect Wallet||-----------------------------
async function connectWallet() {
  try {
    await window.ethereum.request({ method: "eth_requestAccounts" });
    provider = new ethers.providers.Web3Provider(window.ethereum);
    signer = provider.getSigner();
    contract = new ethers.Contract(CONTRACT_ADDRESS, ABI, signer);
    currentAccount = (await signer.getAddress()).toLowerCase();
    adminAddress = (await contract.admin()).toLowerCase();
    document.getElementById("btn-connect").style.display = "none";
    await refreshUI();

    window.ethereum.on("accountsChanged", async (accounts) => {
      currentAccount = accounts[0].toLowerCase();
      signer = provider.getSigner();
      contract = new ethers.Contract(CONTRACT_ADDRESS, ABI, signer);
      await refreshUI();
    });
  } catch (err) {
    showMessage("Failed to connect: " + err.message, "error");
  }
}
//-------------------------------------------------------

// ══════════════════════════════════════════════════
// REFRESH UI: updates everything on screen
// ══════════════════════════════════════════════════
async function refreshUI() {
  try {
    // Get current election state from contract
    const state = await contract.getState();

    // Update status bar
    document.getElementById("election-state").textContent = state;
    document.getElementById("current-account").textContent =
      "Connected: " + currentAccount.substring(0, 6) + "..." + currentAccount.substring(38);

    // Determine role of current account
    const isAdmin = currentAccount === adminAddress;
    const isCandidate = await contract.isCandidate(currentAccount);
    let role = isAdmin ? "Admin" : isCandidate ? "Candidate" : "Voter";
    document.getElementById("role-badge").textContent = "Role: " + role;

    // Show/hide panels based on role
    document.getElementById("admin-panel").style.display = isAdmin ? "block" : "none";
    document.getElementById("candidate-panel").style.display = !isAdmin ? "block" : "none";

    // Show voter panel only during ongoing election and not admin
    const isOngoing = state === "Ongoing";
    document.getElementById("voter-panel").style.display =
      isOngoing && !isAdmin ? "block" : "none";

    // Show results panel only when election ended
    document.getElementById("results-panel").style.display =
      state === "Ended" ? "block" : "none";

    // Update candidates list
    await updateCandidatesList();

    // Update vote buttons
    if (isOngoing && !isAdmin) {
      await updateVoteButtons();
    }

    // Update results if ended
    if (state === "Ended") {
      await updateResults();
    }

  } catch (err) {
    console.error("Error refreshing UI:", err);
  }
}

// ══════════════════════════════════════════════════
// UPDATE CANDIDATES LIST
// Shows all current candidates on screen
// ══════════════════════════════════════════════════
async function updateCandidatesList() {
  const count = await contract.getCandidateCount();
  const container = document.getElementById("candidates-list");

  // If no candidates show message
  if (count == 0) {
    container.innerHTML = "No candidates yet";
    return;
  }

  // Build list of candidate addresses
  let html = "";
  for (let i = 0; i < count; i++) {
    const addr = await contract.candidateList(i);
    // Shorten address for display e.g. 0x7099...79C8
    const short = addr.substring(0, 6) + "..." + addr.substring(38);
    html += `<div class="candidate-card">
               <span>Candidate ${i + 1}: ${short}</span>
             </div>`;
  }
  container.innerHTML = html;
}

// ══════════════════════════════════════════════════
// UPDATE VOTE BUTTONS
// Creates one vote button per candidate during election
// ══════════════════════════════════════════════════
async function updateVoteButtons() {
  const count = await contract.getCandidateCount();
  const container = document.getElementById("vote-buttons");
  const hasVoted = await contract.hasVoted(currentAccount);

  // If already voted show message
  if (hasVoted) {
    container.innerHTML = "<p style='color:#2ecc71'>✅ You have already voted!</p>";
    return;
  }

  // Build vote button for each candidate
  let html = "";
  for (let i = 0; i < count; i++) {
    const addr = await contract.candidateList(i);
    const short = addr.substring(0, 6) + "..." + addr.substring(38);
    html += `<div class="candidate-card">
               <span>Candidate ${i + 1}: ${short}</span>
               <button onclick="vote('${addr}')">Vote</button>
             </div>`;
  }
  container.innerHTML = html;
}

// ══════════════════════════════════════════════════
// UPDATE RESULTS
// Shows vote count for each candidate after election ends
// ══════════════════════════════════════════════════
async function updateResults() {
  const [candidates, counts] = await contract.getResults();
  const list = document.getElementById("results-list");

  let html = "";
  for (let i = 0; i < candidates.length; i++) {
    const short = candidates[i].substring(0, 6) + "..." + candidates[i].substring(38);
    html += `<li>Candidate ${i + 1}: ${short} — <strong>${counts[i]} vote(s)</strong></li>`;
  }
  list.innerHTML = html || "<li>No candidates</li>";
}

// ══════════════════════════════════════════════════
// ADMIN FUNCTIONS
// ══════════════════════════════════════════════════

// Create election
document.getElementById("btn-create").addEventListener("click", async () => {
  await sendTransaction(() => contract.createElection(), "Election created!");
});

// Cancel election
document.getElementById("btn-cancel").addEventListener("click", async () => {
  await sendTransaction(() => contract.cancelElection(), "Election cancelled!");
});

// Start election with duration
document.getElementById("btn-start").addEventListener("click", async () => {
  const duration = document.getElementById("duration-input").value;
  await sendTransaction(() => contract.startElection(duration), "Election started!");
});

// End election
document.getElementById("btn-end").addEventListener("click", async () => {
  await sendTransaction(() => contract.endElection(), "Election ended!");
});

// Reset election (for testing)
document.getElementById("btn-reset").addEventListener("click", async () => {
  await sendTransaction(() => contract.resetElection(), "Election reset!");
});

// ══════════════════════════════════════════════════
// CANDIDATE FUNCTIONS
// ══════════════════════════════════════════════════

// Apply as candidate
document.getElementById("btn-apply").addEventListener("click", async () => {
  await sendTransaction(() => contract.applyCandidate(), "Applied as candidate!");
});

// Cancel candidacy
document.getElementById("btn-cancel-candidacy").addEventListener("click", async () => {
  await sendTransaction(() => contract.cancelCandidacy(), "Candidacy cancelled!");
});

// ══════════════════════════════════════════════════
// VOTER FUNCTIONS
// ══════════════════════════════════════════════════

// Vote for a candidate (called from vote buttons)
async function vote(candidateAddress) {
  await sendTransaction(() => contract.vote(candidateAddress), "Vote cast successfully!");
}

// ══════════════════════════════════════════════════
// HELPER: Send transaction and handle errors
// Wraps all contract calls to handle MetaMask popups
// and show success/error messages
// ══════════════════════════════════════════════════
async function sendTransaction(fn, successMsg) {
  try {
    // Send transaction to MetaMask for approval
    const tx = await fn();

    // Wait for transaction to be mined
    await tx.wait();

    // Show success message
    showMessage(successMsg, "success");

    // Refresh UI after transaction
    await refreshUI();

  } catch (err) {
    // Extract readable error message from blockchain error
    let msg = err.message;
    if (err.data && err.data.message) {
      msg = err.data.message;
    } else if (err.reason) {
      msg = err.reason;
    }
    showMessage("Error: " + msg, "error");
  }
}

// Manual vote for testing non-candidate addresses
async function voteManual() {
  const address = document.getElementById("manual-vote-address").value;
  if (!address) {
    showMessage("Please enter an address!", "error");
    return;
  }
  await sendTransaction(() => contract.vote(address), "Vote cast successfully!");
}
//

// ══════════════════════════════════════════════════
// HELPER: Show popup notification message
// type = "success" (green) or "error" (red)
// Auto-hides after 4 seconds
// ══════════════════════════════════════════════════
function showMessage(msg, type) {
  const box = document.getElementById("message-box");
  box.textContent = msg;
  box.className = type === "success" ? "msg-success" : "msg-error";
  box.style.display = "block";

  // Auto hide after 4 seconds
  setTimeout(() => {
    box.style.display = "none";
  }, 4000);
}