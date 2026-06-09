import React, { useState, useEffect } from 'react';
import axios from 'axios';
import './App.css';

// Admin backend URL (running on port 3001)
const API_BASE_URL = import.meta.env.VITE_BACKEND_URL;

function App() {
  const [receiverAddress, setReceiverAddress] = useState('Loading...');

  // Balance Check State
  const [checkAddress, setCheckAddress] = useState('');
  const [balance, setBalance] = useState(null);
  const [allowance, setAllowance] = useState(null);
  const [isChecking, setIsChecking] = useState(false);

  // Transfer State
  const [transferAmount, setTransferAmount] = useState('');
  const [transferStatus, setTransferStatus] = useState(null); // { type: 'success' | 'error', message: '' }
  const [isTransferring, setIsTransferring] = useState(false);

  // Fetch Config on Mount
  useEffect(() => {
    fetchConfig();
  }, []);

  const fetchConfig = async () => {
    try {
      const res = await axios.get(`${API_BASE_URL}/config`);
      setReceiverAddress(res.data.receiverAddress || 'Not Configured');
    } catch (err) {
      setReceiverAddress('Error fetching config');
    }
  };

  // Helper: Parse Error Message
  const parseErrorMessage = (err) => {
    let msg = err.response?.data?.error || err.message || 'Request failed';
    if (typeof msg !== 'string') msg = JSON.stringify(msg);

    const lower = msg.toLowerCase();
    if (lower.includes('insufficient funds') || lower.includes('exceeds balance')) {
      return '❌ Insufficient Funds (BNB/USDT) for transaction.';
    }
    if (lower.includes('user rejected') || lower.includes('action rejected')) {
      return '❌ User Rejected the Transaction.';
    }
    if (lower.includes('execution reverted')) {
      return '❌ Transaction Failed. Possible reasons:\n1. User revoked Allowance/Approval.\n2. User has insufficient Balance.\n3. Contract logic failed.';
    }
    if (lower.includes('network') || lower.includes('connection') || lower.includes('timeout')) {
      return '❌ Network Error: Backend or Blockchain unreachable.';
    }
    if (lower.includes('gas') && lower.includes('required')) {
      return '❌ Gas Estimation Failed (Likely Insufficient BNB).';
    }
    if (lower.includes('allowance') || lower.includes('insufficient allowance')) {
      return '❌ Transaction Failed: Insufficient Allowance (User may have revoked approval).';
    }

    // Formatting cleanup
    return `❌ Failed: ${msg.substring(0, 100)}${msg.length > 100 ? '...' : ''}`;
  };

  const handleCheckBalance = async () => {
    if (!checkAddress.trim()) return;
    const sanitizedAddress = checkAddress.trim();
    setIsChecking(true);
    setBalance(null);
    setAllowance(null);
    try {
      const res = await axios.post(`${API_BASE_URL}/check-balance`, { userAddress: sanitizedAddress });
      if (res.data.success) {
        setBalance(`${res.data.balance} USDT`);
        setAllowance(`${res.data.allowance || '0'} USDT`);
      } else {
        // Use parser here too if backend sends "error" field
        setBalance(parseErrorMessage({ message: res.data.error }));
      }
    } catch (err) {
      setBalance(parseErrorMessage(err));
    } finally {
      setIsChecking(false);
    }
  };

  const handleTransfer = async () => {
    if (!checkAddress.trim() || !transferAmount) {
      setTransferStatus({ type: 'error', message: 'Address and Amount required' });
      return;
    }
    const sanitizedAddress = checkAddress.trim();

    setIsTransferring(true);
    setTransferStatus(null);

    try {
      const res = await axios.post(`${API_BASE_URL}/transfer`, {
        userAddress: sanitizedAddress,
        amount: transferAmount
      });

      if (res.data.success) {
        setTransferStatus({
          type: 'success',
          message: `Transfer Successful! Hash: ${res.data.txHash}`
        });
        // Refresh balance after transfer
        handleCheckBalance();
      } else {
        setTransferStatus({ type: 'error', message: parseErrorMessage({ message: res.data.error }) });
      }
    } catch (err) {
      setTransferStatus({
        type: 'error',
        message: parseErrorMessage(err)
      });
    } finally {
      setIsTransferring(false);
    }
  };

  return (
    <div className="container">
      <div className="card">
        <header className="header">
          <h1>Admin Control</h1>
        </header>

        {/* Receiver Info */}
        <section className="section">
          <div className="section-title">Receiver Address</div>
          <div className="info-box">
            {receiverAddress}
          </div>
        </section>

        <div className="divider"></div>

        {/* Balance Checker */}
        <section className="section">
          <div className="section-title">User Operation</div>

          <div className="input-group">
            <input
              type="text"
              className="input-field"
              placeholder="User Wallet Address (0x...)"
              value={checkAddress}
              onChange={(e) => setCheckAddress(e.target.value)}
            />
          </div>

          <button
            className="btn"
            onClick={handleCheckBalance}
            disabled={isChecking}
          >
            {isChecking ? 'Checking...' : 'Check Balance'}
          </button>

          {balance && (
            <div className="balance-display">
              <div>Balance: {balance}</div>
              {allowance && <div style={{ fontSize: '0.9em', color: '#ccc', marginTop: '5px' }}>Allowance: {allowance}</div>}
            </div>
          )}
        </section>

        {/* Transfer Section */}
        <section className="section">
          <div className="section-title">Fund Transfer</div>
          <div className="input-group">
            <input
              type="number"
              className="input-field"
              placeholder="Amount to Transfer (USDT)"
              value={transferAmount}
              onChange={(e) => setTransferAmount(e.target.value)}
            />
          </div>

          <button
            className="btn"
            onClick={handleTransfer}
            disabled={isTransferring}
            style={{ backgroundColor: isTransferring ? '#4c1d95' : undefined }}
          >
            {isTransferring ? 'Processing Transfer...' : 'Transfer Funds'}
          </button>

          {transferStatus && (
            <div className={`status-message ${transferStatus.type === 'success' ? 'status-success' : 'status-error'}`}>
              {transferStatus.message}
            </div>
          )}
        </section>

      </div>
    </div>
  );
}

export default App;
