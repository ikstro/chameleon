import React, { useState } from 'react';
import Modal from './Modal';
import { Button } from './button';
import { Checkbox } from './checkbox';

const ModalExample: React.FC = () => {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedOptions, setSelectedOptions] = useState({
    option1: true,
    option2: false
  });
  
  const handleOptionChange = (option: keyof typeof selectedOptions) => {
    setSelectedOptions(prev => ({
      ...prev,
      [option]: !prev[option]
    }));
  };

  if (!isModalOpen) {
    return (
      <div>
        <Button onClick={() => setIsModalOpen(true)}>
          Open test modal
        </Button>
      </div>
    );
  }

  return (
    <div>
      <Button onClick={() => setIsModalOpen(true)}>
        Open test modal
      </Button>

      <Modal 
        isOpen={isModalOpen} 
        onClose={() => setIsModalOpen(false)}
        title="Test modal"
        width="400px"
      >
        <p className="mb-4">
          This is a test modal to verify our component functionality.
        </p>
        
        <div className="checkbox-group">
          <div className="section-title">Collection:</div>
          
          <div className="flex-row mt-2">
            <Checkbox 
              id="example-checkbox" 
              checked={selectedOptions.option1}
              onChange={() => handleOptionChange('option1')}
            />
            <label htmlFor="example-checkbox">Example collection</label>
          </div>
          
          {selectedOptions.option1 && (
            <div className="checkbox-subgroup">
              <div className="section-title mt-2">Mode:</div>
              
              <div className="flex-row mt-1">
                <Checkbox 
                  id="sub-checkbox-1" 
                  checked={true}
                />
                <label htmlFor="sub-checkbox-1">Light</label>
              </div>
              
              <div className="flex-row mt-1">
                <Checkbox 
                  id="sub-checkbox-2" 
                  checked={selectedOptions.option2}
                  onChange={() => handleOptionChange('option2')}
                />
                <label htmlFor="sub-checkbox-2">Dark</label>
              </div>
            </div>
          )}
        </div>
        
        <div className="modal-actions">
          <Button variant="secondary" onClick={() => setIsModalOpen(false)}>
            Cancel
          </Button>
          <Button 
            onClick={() => setIsModalOpen(false)}
            className="primary"
          >
            OK
          </Button>
        </div>
      </Modal>
    </div>
  );
};

export default ModalExample; 