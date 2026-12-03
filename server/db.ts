import mongoose from 'mongoose';
import 'dotenv/config';


export async function connectMongo(): Promise<void> {
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    throw new Error('MONGODB_URI is missing in .env');
  }
  if (mongoose.connection.readyState === 1) {
    return;
  }
  await mongoose.connect(uri);
  console.log('Connected to MongoDB Atlas');
}


export function getDbStatus(): { connected: boolean; state: string } {
  const stateMap: Record<number, string> = {
    0: 'disconnected',
    1: 'connected',
    2: 'connecting',
    3: 'disconnecting',
  };
  const readyState = mongoose.connection.readyState;
  return {
    connected: readyState === 1,
    state: stateMap[readyState] ?? 'unknown',
  };
}
