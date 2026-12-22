import React, { useState } from 'react';
import SubTabs from './SubTabs';
import PurchaseHistory from './PurchaseHistory';
import MovementHistory from './MovementHistory';

const HistoryTab = ({ refreshKey }) => {
  const [view, setView] = useState('purchase');

  return (
    <div className="space-y-4">
      <SubTabs value={view} onChange={setView} tabs={[['purchase', 'কেনার History'], ['movement', 'Stock-এর হিসাব']]} />
      {view === 'purchase' ? <PurchaseHistory refreshKey={refreshKey} /> : <MovementHistory refreshKey={refreshKey} />}
    </div>
  );
};

export default HistoryTab;
