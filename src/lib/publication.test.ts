import { describe, it, expect } from 'vitest';
import { validateListing, validateOffer, publicationError } from './publication';
const listing = { title: 'Maison', description: 'Description complète', city_id: 'ville', price: '25000 $', images: ['photo'] };
describe('publication WhatHouse', () => {
  it('exige une ville', () => expect(() => validateListing({ ...listing, city_id: null })).toThrow('ville'));
  it('exige un prix', () => expect(() => validateListing({ ...listing, price: '' })).toThrow('prix'));
  it('exige une photo', () => expect(() => validateListing({ ...listing, images: [] })).toThrow('photo'));
  it('accepte une annonce complète sans données Zwandako', () => expect(() => validateListing(listing)).not.toThrow());
  it('accepte une offre sans photo', () => expect(() => validateOffer({ title: 'Offre', description: 'Texte', city_id: 'ville', price: '200 $' })).not.toThrow());
  it('explique le refus du groupe', () => expect(publicationError({ code: '42501' })).toContain('membre'));
});
