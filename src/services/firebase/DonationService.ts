import { BaseFirebaseService, type BaseFirebaseOps } from './BaseFirebaseService';
import { DonationServiceCore } from './DonationService.core';
import type { Donation } from '@/types/firebase-entities';

export class DonationService extends BaseFirebaseService<Donation> {
  private readonly core = new DonationServiceCore(this);

  constructor(ops?: BaseFirebaseOps) {
    super('donations', ops);
  }

  async getDonationsByStatus(status: Donation['status']): Promise<Donation[]> {
    return this.core.getDonationsByStatus(status);
  }

  async getDonationsByDonor(donorId: string): Promise<Donation[]> {
    return this.core.getDonationsByDonor(donorId);
  }

  async getDonationsByMethod(method: Donation['method']): Promise<Donation[]> {
    return this.core.getDonationsByMethod(method);
  }

  async getTotalByPeriod(startDate: string, endDate: string): Promise<number> {
    return this.core.getTotalByPeriod(startDate, endDate);
  }

  async confirmDonation(donationId: string): Promise<Donation | null> {
    return this.core.confirmDonation(donationId);
  }

  async cancelDonation(donationId: string): Promise<Donation | null> {
    return this.core.cancelDonation(donationId);
  }
}

export const donationService = new DonationService();
export default donationService;
