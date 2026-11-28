
// ============ pages/profile.js ============
import { useState, useEffect } from 'react';
import { useRouter } from 'next/router';
import { useAuth } from '../context/AuthContext';
import { authService } from '../services/authService';
import LoyaltyCard from '../components/LoyaltyCard';
import { phoneInput } from '../utils/format';

export default function ProfilePage() {
  const router = useRouter();
  const { user, isAuthenticated, checkAuth, loading: authLoading } = useAuth();
  const [formData, setFormData] = useState({
    firstName: '',
    lastName: '',
    phone: '',
    address: '',
    city: '',
    state: '',
    zipCode: '',
    country: ''
  });
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');
  const phoneLocked = !!user?.phone;

  useEffect(() => {
    if (authLoading) return;
    if (!isAuthenticated()) {
      router.push('/auth/login?redirect=/profile');
      return;
    }

    if (user) {
      setFormData({
        firstName: user.firstName || '',
        lastName: user.lastName || '',
        phone: user.phone || '',
        address: user.address || '',
        city: user.city || '',
        state: user.state || '',
        zipCode: user.zipCode || '',
        country: user.country || ''
      });
    }
  }, [user, isAuthenticated, authLoading]);

  const handleChange = (e) => {
    const { name } = e.target;
    const value = name === 'phone' || name === 'customerPhone' ? phoneInput(e.target.value) : e.target.value;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const digits = String(formData.phone || '');
    if (!phoneLocked && !/^[6-9]\d{9}$/.test(digits)) {
      setMessage('Please enter a valid 10-digit mobile number');
      return;
    }
    if (!phoneLocked && !confirm(`Mobile number ${digits} save karein? Ye baad me khud badal nahi sakte.`)) return;
    setLoading(true);
    setMessage('');

    try {
      await authService.updateProfile({ ...formData, phone: phoneLocked ? user.phone : digits });
      await checkAuth();
      setMessage('Profile updated successfully!');
    } catch (error) {
      setMessage(error.response?.data?.message || 'Update failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="profile-page">
      <div className="container">
        <h1>My Profile</h1>

        {user && !user.phone && (
          <div className="message error">
            Apna mobile number add karein — bills aur TDC loyalty points isi number se judte hain.
          </div>
        )}
        {user && user.phone && <LoyaltyCard phoneKey={user.phone} />}

        {message && (
          <div className={`message ${message.includes('success') ? 'success' : 'error'}`}>
            {message}
          </div>
        )}

        <form onSubmit={handleSubmit} className="profile-form">
          <div className="form-row">
            <div className="form-group">
              <label>First Name</label>
              <input
                type="text"
                name="firstName"
                value={formData.firstName}
                onChange={handleChange}
                required
              />
            </div>

            <div className="form-group">
              <label>Last Name</label>
              <input
                type="text"
                name="lastName"
                value={formData.lastName}
                onChange={handleChange}
                required
              />
            </div>
          </div>

          <div className="form-group">
            <label>Email</label>
            <input
              type="email"
              value={user?.email || ''}
              disabled
              className="disabled"
            />
          </div>

          <div className="form-group" id="phone">
            <label>Mobile number *</label>
            <input
              type="tel"
              name="phone"
              inputMode="numeric"
              maxLength={10}
              pattern="[6-9][0-9]{9}"
              value={formData.phone}
              onChange={handleChange}
              readOnly={phoneLocked}
              className={phoneLocked ? 'disabled' : ''}
              placeholder="10-digit mobile number"
              required
            />
            <small style={{ color: '#666' }}>
              {phoneLocked
                ? 'Number change karna ho to shop se contact karein.'
                : 'Shop pe isi number se aapke TDC loyalty points judenge. Save ke baad badla nahi ja sakta.'}
            </small>
          </div>

          <div className="form-group">
            <label>Address</label>
            <input
              type="text"
              name="address"
              value={formData.address}
              onChange={handleChange}
            />
          </div>

          <div className="form-row">
            <div className="form-group">
              <label>City</label>
              <input
                type="text"
                name="city"
                value={formData.city}
                onChange={handleChange}
              />
            </div>

            <div className="form-group">
              <label>State</label>
              <input
                type="text"
                name="state"
                value={formData.state}
                onChange={handleChange}
              />
            </div>
          </div>

          <div className="form-row">
            <div className="form-group">
              <label>ZIP Code</label>
              <input
                type="text"
                name="zipCode"
                value={formData.zipCode}
                onChange={handleChange}
              />
            </div>

            <div className="form-group">
              <label>Country</label>
              <input
                type="text"
                name="country"
                value={formData.country}
                onChange={handleChange}
              />
            </div>
          </div>

          <button type="submit" className="btn btn-primary" disabled={loading}>
            {loading ? 'Updating...' : 'Update Profile'}
          </button>
        </form>
      </div>
    </div>
  );
}