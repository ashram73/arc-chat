// wallet.js — MetaMask wallet with smart contract payment support
import { ethers } from 'ethers';

export function getEthereum() {
  if (typeof window === 'undefined') return null;
  return window.ethereum || null;
}

export function hasWallet() {
  return !!getEthereum();
}

export async function connectWallet() {
  const eth = getEthereum();
  if (!eth) throw new Error('No wallet detected. Please install MetaMask.');
  const accounts = await eth.request({ method: 'eth_requestAccounts' });
  return accounts[0];
}

export function disconnectWallet() { return; } // MetaMask has no programmatic disconnect

export async function getCurrentAccount() {
  const eth = getEthereum();
  if (!eth) return null;
  try {
    const accs = await eth.request({ method: 'eth_accounts' });
    return accs[0] || null;
  } catch {
    return null;
  }
}

export async function ensureArcNetwork(config) {
  const eth = getEthereum();
  if (!eth) throw new Error('No wallet detected');
  const chainIdHex = '0x' + config.chainId.toString(16);
  const current = await eth.request({ method: 'eth_chainId' });
  if (current.toLowerCase() === chainIdHex.toLowerCase()) return;
  try {
    await eth.request({
      method: 'wallet_switchEthereumChain',
      params: [{ chainId: chainIdHex }],
    });
  } catch (switchErr) {
    if (switchErr.code === 4902) {
      await eth.request({
        method: 'wallet_addEthereumChain',
        params: [{
          chainId: chainIdHex,
          chainName: config.chainName,
          rpcUrls: [config.rpcUrl],
          nativeCurrency: { name: 'ETH', symbol: 'ETH', decimals: 18 },
          blockExplorerUrls: config.explorerUrl ? [config.explorerUrl] : [],
        }],
      });
    } else {
      throw switchErr;
    }
  }
}

export async function signMessage(address, message) {
  const eth = getEthereum();
  if (!eth) throw new Error('No wallet detected');
  const hexMessage = '0x' + Array.from(new TextEncoder().encode(message))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
  return await eth.request({
    method: 'personal_sign',
    params: [hexMessage, address],
  });
}

const ERC20_ABI = [
  'function transfer(address to, uint256 amount) returns (bool)',
  'function approve(address spender, uint256 amount) returns (bool)',
  'function allowance(address owner, address spender) view returns (uint256)',
];
const PAYMENT_CONTRACT_ABI = ['function pay()'];

/**
 * Send payment. Smart contract path requires two txs (approve + pay).
 * If existing allowance covers the amount, only pay() is sent.
 */
export async function sendUSDCPayment(config) {
  const eth = getEthereum();
  if (!eth) throw new Error('No wallet detected');
  await ensureArcNetwork(config);
  const provider = new ethers.BrowserProvider(eth);
  const signer = await provider.getSigner();
  const userAddress = await signer.getAddress();
  const amount = BigInt(config.paymentAmountRaw);

  if (config.useContract && config.paymentContractAddress) {
    const usdc = new ethers.Contract(config.usdcAddress, ERC20_ABI, signer);
    const contract = new ethers.Contract(config.paymentContractAddress, PAYMENT_CONTRACT_ABI, signer);
    const current = await usdc.allowance(userAddress, config.paymentContractAddress);
    if (current < amount) {
      const approveTx = await usdc.approve(config.paymentContractAddress, amount);
      await approveTx.wait(1);
    }
    const tx = await contract.pay();
    return tx.hash;
  }

  // Direct transfer fallback
  const usdc = new ethers.Contract(config.usdcAddress, ERC20_ABI, signer);
  const tx = await usdc.transfer(config.receiverAddress, amount);
  return tx.hash;
}

export async function waitForTx(txHash, confirmations = 1) {
  const eth = getEthereum();
  const provider = new ethers.BrowserProvider(eth);
  return await provider.waitForTransaction(txHash, confirmations);
}

export function onWalletChange({ onAccount, onChain }) {
  const eth = getEthereum();
  if (!eth || !eth.on) return () => {};
  const accountsHandler = (accounts) => onAccount?.(accounts[0] || null);
  const chainHandler = (chainId) => onChain?.(chainId);
  eth.on('accountsChanged', accountsHandler);
  eth.on('chainChanged', chainHandler);
  return () => {
    if (eth.removeListener) {
      eth.removeListener('accountsChanged', accountsHandler);
      eth.removeListener('chainChanged', chainHandler);
    }
  };
}

export function shortAddress(addr) {
  if (!addr) return '';
  return `${addr.slice(0, 6)}…${addr.slice(-4)}`;
}
