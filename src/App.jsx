import React, { useState, useEffect } from 'react';
import { ethers } from 'ethers';

// Contract ABI (simplified for key functions)
const LOTTERY_ABI = [
  "function buyTickets(uint256 _numTickets) external payable",
  "function endLottery() external",
  "function claimPrize(uint256 _lotteryId) external",
  "function startNewLottery(uint256 _ticketPrice) external",
  "function getCurrentLotteryInfo() external view returns (uint256, uint256, uint256, uint256, uint8, uint256)",
  "function getUserTickets(address _user) external view returns (uint256)",
  "function getUserLotteryHistory(address _user) external view returns (uint256[])",
  "function getLotteryDetails(uint256 _lotteryId) external view returns (uint256, uint256, address, uint256, uint256, bool, uint256)",
  "function owner() external view returns (address)",
  "event TicketPurchased(address indexed buyer, uint256 indexed lotteryId, uint256 ticketNumber)",
  "event LotteryEnded(uint256 indexed lotteryId, address indexed winner, uint256 prizeAmount)",
  "event PrizeClaimed(uint256 indexed lotteryId, address indexed winner, uint256 amount)",
  "event NewLotteryStarted(uint256 indexed lotteryId, uint256 ticketPrice)"
];

const SimpleLottery = () => {
  const [account, setAccount] = useState('');
  const [contract, setContract] = useState(null);
  const [provider, setSigner] = useState(null);
  const [loading, setLoading] = useState(false);
  
  // Lottery state
  const [lotteryInfo, setLotteryInfo] = useState({
    id: 0,
    prizePool: '0',
    totalTickets: 0,
    ticketPrice: '0',
    state: 0,
    participantCount: 0
  });
  
  const [userTickets, setUserTickets] = useState(0);
  const [ticketsToBuy, setTicketsToBuy] = useState(1);
  const [lotteryHistory, setLotteryHistory] = useState([]);
  const [isOwner, setIsOwner] = useState(false);
  const [newTicketPrice, setNewTicketPrice] = useState('');
  const [selectedHistory, setSelectedHistory] = useState(null);

  // Contract address - replace with your deployed contract
  const CONTRACT_ADDRESS = "0x4D20039255422ca085f25daA8fA4e577a7Cb1d44";

  const lotteryStates = ['OPEN', 'CALCULATING', 'CLOSED'];

  useEffect(() => {
    initializeApp();
  }, []);

  useEffect(() => {
    if (contract && account) {
      loadLotteryData();
      setupEventListeners();
    }
  }, [contract, account]);

  const initializeApp = async () => {
    if (typeof window.ethereum !== 'undefined') {
      try {
        await window.ethereum.request({ method: 'eth_requestAccounts' });
        const provider = new ethers.providers.Web3Provider(window.ethereum);
        const signer = provider.getSigner();
        const address = await signer.getAddress();
        
        const lotteryContract = new ethers.Contract(CONTRACT_ADDRESS, LOTTERY_ABI, signer);
        
        setAccount(address);
        setContract(lotteryContract);
        setSigner(signer);

        // Check if user is owner
        const owner = await lotteryContract.owner();
        setIsOwner(owner.toLowerCase() === address.toLowerCase());
        
      } catch (error) {
        console.error('Error connecting to wallet:', error);
      }
    }
  };

  const setupEventListeners = () => {
    if (contract) {
      contract.on('TicketPurchased', (buyer, lotteryId, ticketNumber) => {
        if (buyer.toLowerCase() === account.toLowerCase()) {
          loadLotteryData();
        }
      });

      contract.on('LotteryEnded', (lotteryId, winner, prizeAmount) => {
        loadLotteryData();
        loadLotteryHistory();
      });

      contract.on('NewLotteryStarted', (lotteryId, ticketPrice) => {
        loadLotteryData();
      });
    }
  };

  const loadLotteryData = async () => {
    if (!contract || !account) return;
    
    try {
      const info = await contract.getCurrentLotteryInfo();
      setLotteryInfo({
        id: info[0].toNumber(),
        prizePool: ethers.utils.formatEther(info[1]),
        totalTickets: info[2].toNumber(),
        ticketPrice: ethers.utils.formatEther(info[3]),
        state: info[4],
        participantCount: info[5].toNumber()
      });

      const tickets = await contract.getUserTickets(account);
      setUserTickets(tickets.toNumber());

      loadLotteryHistory();
    } catch (error) {
      console.error('Error loading lottery data:', error);
    }
  };

  const loadLotteryHistory = async () => {
    if (!contract || !account) return;
    
    try {
      const historyIds = await contract.getUserLotteryHistory(account);
      const historyPromises = historyIds.map(async (id) => {
        const details = await contract.getLotteryDetails(id.toNumber());
        return {
          id: details[0].toNumber(),
          prizePool: ethers.utils.formatEther(details[1]),
          winner: details[2],
          winningTicket: details[3].toNumber(),
          totalTickets: details[4].toNumber(),
          claimed: details[5],
          endTime: new Date(details[6].toNumber() * 1000).toLocaleString()
        };
      });
      
      const history = await Promise.all(historyPromises);
      setLotteryHistory(history.reverse());
    } catch (error) {
      console.error('Error loading lottery history:', error);
    }
  };

  const buyTickets = async () => {
    if (!contract || ticketsToBuy <= 0) return;
    
    setLoading(true);
    try {
      const totalCost = ethers.utils.parseEther(
        (parseFloat(lotteryInfo.ticketPrice) * ticketsToBuy).toString()
      );
      
      const tx = await contract.buyTickets(ticketsToBuy, { value: totalCost });
      await tx.wait();
      
      setTicketsToBuy(1);
    } catch (error) {
      console.error('Error buying tickets:', error);
      alert('Failed to buy tickets: ' + error.message);
    }
    setLoading(false);
  };

  const endLottery = async () => {
    if (!contract) return;
    
    setLoading(true);
    try {
      const tx = await contract.endLottery();
      await tx.wait();
    } catch (error) {
      console.error('Error ending lottery:', error);
      alert('Failed to end lottery: ' + error.message);
    }
    setLoading(false);
  };

  const claimPrize = async (lotteryId) => {
    if (!contract) return;
    
    setLoading(true);
    try {
      const tx = await contract.claimPrize(lotteryId);
      await tx.wait();
      loadLotteryHistory();
    } catch (error) {
      console.error('Error claiming prize:', error);
      alert('Failed to claim prize: ' + error.message);
    }
    setLoading(false);
  };

  const startNewLottery = async () => {
    if (!contract || !newTicketPrice) return;
    
    setLoading(true);
    try {
      const ticketPrice = ethers.utils.parseEther(newTicketPrice);
      const tx = await contract.startNewLottery(ticketPrice);
      await tx.wait();
      setNewTicketPrice('');
    } catch (error) {
      console.error('Error starting new lottery:', error);
      alert('Failed to start new lottery: ' + error.message);
    }
    setLoading(false);
  };

  const isWinner = (lottery) => {
    return lottery.winner.toLowerCase() === account.toLowerCase();
  };

  if (!account) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-purple-900 via-blue-900 to-indigo-900 flex items-center justify-center">
        <div className="bg-white rounded-lg shadow-xl p-8 text-center">
          <h1 className="text-2xl font-bold text-gray-800 mb-4">Simple Lottery dApp</h1>
          <p className="text-gray-600 mb-6">Connect your wallet to participate in the lottery</p>
          <button
            onClick={initializeApp}
            className="bg-blue-600 text-white px-6 py-2 rounded-lg hover:bg-blue-700 transition-colors"
          >
            Connect Wallet
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-purple-900 via-blue-900 to-indigo-900 p-4">
      <div className="max-w-6xl mx-auto">
        {/* Header */}
        <div className="bg-white rounded-lg shadow-xl p-6 mb-6">
          <h1 className="text-3xl font-bold text-gray-800 mb-2">🎰 Simple Lottery</h1>
          <p className="text-gray-600">Buy tickets and win the prize pool!</p>
          <p className="text-sm text-gray-500 mt-2">Connected: {account}</p>
          {isOwner && <span className="inline-block bg-red-100 text-red-800 px-2 py-1 rounded text-xs mt-2">Owner</span>}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Current Lottery */}
          <div className="bg-white rounded-lg shadow-xl p-6">
            <h2 className="text-2xl font-bold text-gray-800 mb-4">Current Lottery #{lotteryInfo.id}</h2>
            
            <div className="space-y-4">
              <div className="bg-gray-50 p-4 rounded-lg">
                <div className="grid grid-cols-2 gap-4 text-sm">
                  <div>
                    <span className="font-medium text-gray-600">Prize Pool:</span>
                    <p className="text-xl font-bold text-green-600">{parseFloat(lotteryInfo.prizePool).toFixed(4)} ETH</p>
                  </div>
                  <div>
                    <span className="font-medium text-gray-600">Ticket Price:</span>
                    <p className="text-lg font-semibold">{parseFloat(lotteryInfo.ticketPrice).toFixed(4)} ETH</p>
                  </div>
                  <div>
                    <span className="font-medium text-gray-600">Total Tickets:</span>
                    <p className="text-lg font-semibold">{lotteryInfo.totalTickets}</p>
                  </div>
                  <div>
                    <span className="font-medium text-gray-600">Participants:</span>
                    <p className="text-lg font-semibold">{lotteryInfo.participantCount}</p>
                  </div>
                </div>
              </div>

              <div className="flex items-center space-x-2">
                <span className="font-medium text-gray-600">Status:</span>
                <span className={`px-2 py-1 rounded text-sm font-medium ${
                  lotteryInfo.state === 0 ? 'bg-green-100 text-green-800' :
                  lotteryInfo.state === 1 ? 'bg-yellow-100 text-yellow-800' :
                  'bg-red-100 text-red-800'
                }`}>
                  {lotteryStates[lotteryInfo.state]}
                </span>
              </div>

              <div>
                <span className="font-medium text-gray-600">Your Tickets: </span>
                <span className="text-lg font-bold text-blue-600">{userTickets}</span>
              </div>

              {lotteryInfo.state === 0 && (
                <div className="space-y-3">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Number of Tickets
                    </label>
                    <input
                      type="number"
                      min="1"
                      value={ticketsToBuy}
                      onChange={(e) => setTicketsToBuy(parseInt(e.target.value) || 1)}
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                    <p className="text-sm text-gray-500 mt-1">
                      Total Cost: {(parseFloat(lotteryInfo.ticketPrice) * ticketsToBuy).toFixed(4)} ETH
                    </p>
                  </div>
                  <button
                    onClick={buyTickets}
                    disabled={loading}
                    className="w-full bg-blue-600 text-white py-2 px-4 rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                  >
                    {loading ? 'Buying...' : `Buy ${ticketsToBuy} Ticket${ticketsToBuy > 1 ? 's' : ''}`}
                  </button>
                </div>
              )}

              {isOwner && (
                <div className="border-t pt-4 space-y-3">
                  <h3 className="font-semibold text-gray-800">Owner Controls</h3>
                  {lotteryInfo.state === 0 ? (
                    <button
                      onClick={endLottery}
                      disabled={loading || lotteryInfo.totalTickets === 0}
                      className="w-full bg-red-600 text-white py-2 px-4 rounded-lg hover:bg-red-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                    >
                      {loading ? 'Ending...' : 'End Lottery'}
                    </button>
                  ) : lotteryInfo.state === 2 && (
                    <div className="space-y-2">
                      <input
                        type="text"
                        placeholder="New ticket price (ETH)"
                        value={newTicketPrice}
                        onChange={(e) => setNewTicketPrice(e.target.value)}
                        className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                      />
                      <button
                        onClick={startNewLottery}
                        disabled={loading || !newTicketPrice}
                        className="w-full bg-green-600 text-white py-2 px-4 rounded-lg hover:bg-green-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                      >
                        {loading ? 'Starting...' : 'Start New Lottery'}
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Lottery History */}
          <div className="bg-white rounded-lg shadow-xl p-6">
            <h2 className="text-2xl font-bold text-gray-800 mb-4">Your Lottery History</h2>
            
            {lotteryHistory.length === 0 ? (
              <p className="text-gray-500 text-center py-8">No lottery history found</p>
            ) : (
              <div className="space-y-3 max-h-96 overflow-y-auto">
                {lotteryHistory.map((lottery) => (
                  <div key={lottery.id} className="bg-gray-50 p-4 rounded-lg">
                    <div className="flex justify-between items-start mb-2">
                      <h3 className="font-semibold text-gray-800">Lottery #{lottery.id}</h3>
                      {isWinner(lottery) && (
                        <span className="bg-yellow-100 text-yellow-800 px-2 py-1 rounded text-xs font-medium">
                          WINNER! 🎉
                        </span>
                      )}
                    </div>
                    
                    <div className="text-sm text-gray-600 space-y-1">
                      <p>Prize Pool: {parseFloat(lottery.prizePool).toFixed(4)} ETH</p>
                      <p>Total Tickets: {lottery.totalTickets}</p>
                      <p>Winning Ticket: #{lottery.winningTicket}</p>
                      <p>Ended: {lottery.endTime}</p>
                    </div>

                    {isWinner(lottery) && !lottery.claimed && (
                      <button
                        onClick={() => claimPrize(lottery.id)}
                        disabled={loading}
                        className="mt-3 w-full bg-green-600 text-white py-2 px-4 rounded-lg hover:bg-green-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                      >
                        {loading ? 'Claiming...' : 'Claim Prize'}
                      </button>
                    )}

                    {isWinner(lottery) && lottery.claimed && (
                      <div className="mt-3 bg-green-100 text-green-800 p-2 rounded text-center">
                        Prize Claimed ✅
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Instructions */}
        <div className="bg-white rounded-lg shadow-xl p-6 mt-6">
          <h2 className="text-xl font-bold text-gray-800 mb-3">How it Works</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm text-gray-600">
            <div className="text-center">
              <div className="bg-blue-100 rounded-full w-12 h-12 flex items-center justify-center mx-auto mb-2">
                <span className="text-blue-600 font-bold">1</span>
              </div>
              <p><strong>Buy Tickets</strong><br/>Purchase lottery tickets with ETH</p>
            </div>
            <div className="text-center">
              <div className="bg-green-100 rounded-full w-12 h-12 flex items-center justify-center mx-auto mb-2">
                <span className="text-green-600 font-bold">2</span>
              </div>
              <p><strong>Wait for Draw</strong><br/>Owner ends lottery and selects winner</p>
            </div>
            <div className="text-center">
              <div className="bg-yellow-100 rounded-full w-12 h-12 flex items-center justify-center mx-auto mb-2">
                <span className="text-yellow-600 font-bold">3</span>
              </div>
              <p><strong>Claim Prize</strong><br/>Winners claim 95% of prize pool</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default SimpleLottery;