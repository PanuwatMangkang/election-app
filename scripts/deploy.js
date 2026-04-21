const hre = require("hardhat");

async function main() {
  const [deployer] = await hre.ethers.getSigners();
  console.log("Deploying with account:", deployer.address);

  const Election = await hre.ethers.getContractFactory("Election");
  const election = await Election.deploy();
  await election.waitForDeployment();

  console.log("Election deployed to:", await election.getAddress());
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});