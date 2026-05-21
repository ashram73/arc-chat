// arc.js — Verify USDC payments on Arc (direct transfer OR smart contract mode)
const { ethers } = require('ethers');

const ARC_RPC_URL = process.env.ARC_RPC_URL;
const ARC_CHAIN_ID = parseInt(process.env.ARC_CHAIN_ID, 10);
const USDC_ADDRESS = process.env.USDC_CONTRACT_ADDRESS;
const RECEIVER = process.env.PAYMENT_RECEIVER_ADDRESS;
const PAYMENT_CONTRACT = process.env.PAYMENT_CONTRACT_ADDRESS || null;
const USE_CONTRACT = process.env.USE_PAYMENT_CONTRACT === 'true';
const REQUIRED_AMOUNT_RAW = BigInt(process.env.PAYMENT_AMOUNT_RAW || '5000000');
const CONFIRMATIONS = parseInt(process.env.PAYMENT_CONFIRMATIONS || '2', 10);

if (!ARC_RPC_URL) throw new Error('ARC_RPC_URL not set');
if (!USDC_ADDRESS || !ethers.isAddress(USDC_ADDRESS)) throw new Error('USDC_CONTRACT_ADDRESS invalid');

if (USE_CONTRACT) {
  if (!PAYMENT_CONTRACT || !ethers.isAddress(PAYMENT_CONTRACT)) {
    throw new Error('PAYMENT_CONTRACT_ADDRESS invalid (required when USE_PAYMENT_CONTRACT=true)');
  }
  console.log(`Payment mode: SMART CONTRACT at ${PAYMENT_CONTRACT}`);
} else {
  if (!RECEIVER || !ethers.isAddress(RECEIVER)) throw new Error('PAYMENT_RECEIVER_ADDRESS invalid');
  console.log(`Payment mode: DIRECT TRANSFER to ${RECEIVER}`);
}

const provider = new ethers.JsonRpcProvider(ARC_RPC_URL, ARC_CHAIN_ID);

const TRANSFER_TOPIC = ethers.id('Transfer(address,address,uint256)');
const PAYMENT_TOPIC = ethers.id('Payment(address,uint256,uint256)');

const erc20Iface = new ethers.Interface([
  'event Transfer(address indexed from, address indexed to, uint256 value)',
]);
const paymentIface = new ethers.Interface([
  'event Payment(address indexed payer, uint256 amount, uint256 timestamp)',
]);

async function verifyUSDCPayment(txHash, fromAddress) {
  if (!/^0x[a-fA-F0-9]{64}$/.test(txHash)) throw new Error('Invalid transaction hash format');
  const from = ethers.getAddress(fromAddress);

  const receipt = await provider.getTransactionReceipt(txHash);
  if (!receipt) throw new Error('Transaction not found or still pending');
  if (receipt.status !== 1) throw new Error('Transaction failed on-chain');

  const currentBlock = await provider.getBlockNumber();
  const confirmations = currentBlock - receipt.blockNumber + 1;
  if (confirmations < CONFIRMATIONS) {
    throw new Error(`Not enough confirmations yet (${confirmations}/${CONFIRMATIONS}). Try again shortly.`);
  }

  if (USE_CONTRACT) return verifyContractPayment(receipt, from);
  return verifyDirectTransfer(receipt, from);
}

function verifyContractPayment(receipt, from) {
  let found = null;
  for (const log of receipt.logs) {
    if (log.address.toLowerCase() !== PAYMENT_CONTRACT.toLowerCase()) continue;
    if (!log.topics || log.topics[0] !== PAYMENT_TOPIC) continue;
    try {
      const parsed = paymentIface.parseLog({ topics: log.topics, data: log.data });
      const payer = ethers.getAddress(parsed.args.payer);
      const amount = parsed.args.amount;
      if (payer.toLowerCase() === from.toLowerCase() && amount >= REQUIRED_AMOUNT_RAW) {
        found = { payer, amount: amount.toString() };
        break;
      }
    } catch {}
  }
  if (!found) throw new Error('No matching Payment event found from your wallet');
  return {
    txHash: receipt.hash,
    from: found.payer,
    to: PAYMENT_CONTRACT,
    amountRaw: found.amount,
    blockNumber: receipt.blockNumber,
  };
}

function verifyDirectTransfer(receipt, from) {
  let totalTransferred = 0n;
  for (const log of receipt.logs) {
    if (log.address.toLowerCase() !== USDC_ADDRESS.toLowerCase()) continue;
    if (!log.topics || log.topics[0] !== TRANSFER_TOPIC) continue;
    try {
      const parsed = erc20Iface.parseLog({ topics: log.topics, data: log.data });
      const evFrom = ethers.getAddress(parsed.args.from);
      const evTo = ethers.getAddress(parsed.args.to);
      if (evFrom.toLowerCase() === from.toLowerCase() && evTo.toLowerCase() === RECEIVER.toLowerCase()) {
        totalTransferred += parsed.args.value;
      }
    } catch {}
  }
  if (totalTransferred < REQUIRED_AMOUNT_RAW) {
    throw new Error(`Payment amount too low. Required ${REQUIRED_AMOUNT_RAW}, got ${totalTransferred}`);
  }
  return {
    txHash: receipt.hash,
    from,
    to: RECEIVER,
    amountRaw: totalTransferred.toString(),
    blockNumber: receipt.blockNumber,
  };
}

module.exports = {
  provider,
  verifyUSDCPayment,
  ARC_CHAIN_ID,
  USDC_ADDRESS,
  RECEIVER,
  PAYMENT_CONTRACT,
  USE_CONTRACT,
  REQUIRED_AMOUNT_RAW: REQUIRED_AMOUNT_RAW.toString(),
};
