import type { Donation } from '@/types/firebase-entities';
import type { FirebaseServiceStore } from './BaseFirebaseService.core';

export class DonationServiceCore {
  constructor(
    protected readonly store: Pick<
      FirebaseServiceStore<Donation>,
      'queryByField' | 'list' | 'update' | 'get' | 'create' | 'delete'
    >,
  ) {}

  async getDonationsByStatus(status: Donation['status']): Promise<Donation[]> {
    return this.store.queryByField('status', status);
  }

  async getDonationsByDonor(donorId: string): Promise<Donation[]> {
    return this.store.queryByField('donor_id', donorId);
  }

  async getDonationsByMethod(method: Donation['method']): Promise<Donation[]> {
    return this.store.queryByField('method', method);
  }

  async getTotalByPeriod(startDate: string, endDate: string): Promise<number> {
    const allDonations = await this.store.list();
    const filtered = allDonations.filter(
      (donation) => donation.date >= startDate && donation.date <= endDate,
    );
    return filtered.reduce((total, donation) => total + donation.value, 0);
  }

  async confirmDonation(donationId: string): Promise<Donation | null> {
    return this.store.update(donationId, { status: 'confirmado' } as Partial<Donation>);
  }

  async cancelDonation(donationId: string): Promise<Donation | null> {
    return this.store.update(donationId, { status: 'cancelado' } as Partial<Donation>);
  }
}
