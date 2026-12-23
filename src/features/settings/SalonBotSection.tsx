import React, { useState } from 'react';
import { WhatsAppAiSection } from './WhatsAppAiSection';

export const SalonBotSection: React.FC<{ barbershopId: string; whatsapp?: string }> = ({ barbershopId }) => {
  const [message, setMessage] = useState('');
  return (
    <>
      <WhatsAppAiSection barbershopId={barbershopId} onNotify={text => setMessage(text)} />
      <p role="status" className="text-sm text-text-primary">{message}</p>
    </>
  );
};
