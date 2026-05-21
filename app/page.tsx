'use client';

import { useState, useEffect, useRef } from 'react';
import { supabase } from '../lib/supabase';
import { Html5QrcodeScanner } from 'html5-qrcode';

export default function AssetInspectionAppUI() {
  const [stats, setStats] = useState({ total: 0, audited: 0, broken: 0, pending: 0 });
  const [allAssets, setAllAssets] = useState<any[]>([]);
  const [filteredAssets, setFilteredAssets] = useState<any[]>([]);
  const [selectedAsset, setSelectedAsset] = useState<any | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [isScanning, setIsScanning] = useState(false);
  
  const [editStatus, setEditStatus] = useState('ปกติ');
  const [editNote, setEditNote] = useState('');
  const [uploading, setUploading] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  // ดึงข้อมูลทั้งหมดจากตาราง assets
  const fetchData = async () => {
    try {
      const { data, error } = await supabase.from('assets').select('*');
      if (error) throw error;
      
      if (data) {
        setAllAssets(data);
        setFilteredAssets(data); // ค่าเริ่มต้นให้แสดงทั้งหมดก่อน
        
        const total = data.length;
        const broken = data.filter(item => item['Status'] === 'ชำรุด').length;
        const audited = data.filter(item => item['Status'] === 'ปกติ').length;
        
        setStats({ total, audited, broken, pending: total - audited - broken });
      }
    } catch (err) {
      console.error('Error fetching data:', err);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  // ⚡️ ระบบ Filter อัจฉริยะ พิมพ์ปุ๊บค้นหาเจอทันทีจากทั้ง ชื่อ, ไอดี, หรือสถานที่
  useEffect(() => {
    const query = searchQuery.toLowerCase().trim();
    if (!query) {
      setFilteredAssets(allAssets);
    } else {
      const filtered = allAssets.filter(item => {
        const id = String(item['Asset ID'] || '').toLowerCase();
        const name = String(item['Asset Name'] || '').toLowerCase();
        const location = String(item['Location'] || '').toLowerCase();
        const owner = String(item['Owner'] || '').toLowerCase();
        
        return id.includes(query) || name.includes(query) || location.includes(query) || owner.includes(query);
      });
      setFilteredAssets(filtered);
    }
  }, [searchQuery, allAssets]);

  // ฟังก์ชันเลือกแสดงรายละเอียดครุภัณฑ์
  const handleSelectAsset = (asset: any) => {
    setSelectedAsset(asset);
    setEditStatus(asset['Status'] || 'ปกติ');
    setPreviewUrl(asset['Photo'] || null);
    setEditNote('');
  };

  // กล้องสแกน QR Code
  useEffect(() => {
    let scanner: Html5QrcodeScanner | null = null;
    if (isScanning) {
      scanner = new Html5QrcodeScanner("reader", { fps: 10, qrbox: 250 }, false);
      scanner.render(
        (decodedText) => {
          const found = allAssets.find(item => String(item['Asset ID']).trim() === decodedText.trim());
          if (found) {
            handleSelectAsset(found);
          } else {
            alert('ไม่พบข้อมูลครุภัณฑ์รหัสนี้ในระบบ');
          }
          setIsScanning(false);
          if (scanner) scanner.clear();
        },
        (error) => {}
      );
    }
    return () => {
      if (scanner) scanner.clear().catch(err => console.error(err));
    };
  }, [isScanning, allAssets]);

  // บันทึกข้อมูลไปที่ Supabase
  const handleSaveInspection = async () => {
    if (!selectedAsset) return;
    
    const { error } = await supabase
      .from('assets')
      .update({ 
        'Status': editStatus,
        'Photo': previewUrl
      })
      .eq('Asset ID', selectedAsset['Asset ID']);

    if (error) {
      alert('บันทึกข้อมูลไม่สำเร็จ');
      console.error(error);
    } else {
      alert('🎉 บันทึกผลการตรวจสอบเรียบร้อยแล้ว!');
      fetchData();
      setSelectedAsset(null);
    }
  };

  return (
    <div className="min-h-screen bg-[#f8fafc] p-4 md:p-8 text-slate-800 font-sans antialiased">
      <div className="max-w-7xl mx-auto space-y-6">
        
        {/* Modern Premium Header */}
        <div className="bg-gradient-to-r from-[#0f172a] via-[#1e3a8a] to-[#3b82f6] text-white rounded-3xl p-6 md:p-8 shadow-xl relative overflow-hidden">
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,_var(--tw-gradient-stops))] from-white/10 via-transparent to-transparent opacity-50"></div>
          <div className="relative flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
            <div>
              <span className="bg-blue-500/20 text-blue-300 text-xs font-bold uppercase tracking-wider px-3 py-1 rounded-full border border-blue-400/20">Smart Municipal System</span>
              <h1 className="text-2xl md:text-4xl font-extrabold tracking-tight mt-2">ระบบบริหารและตรวจเช็คครุภัณฑ์</h1>
              <p className="text-blue-200/80 text-xs md:text-sm mt-1">อัปเดตและเชื่อมต่อฐานข้อมูลตรงกับ Supabase เรียบร้อยแล้ว</p>
            </div>
            <div className="bg-white/10 backdrop-blur-md border border-white/10 rounded-2xl p-4 flex items-center gap-3 shadow-inner w-full md:w-auto">
              <div className="h-2.5 w-2.5 rounded-full bg-emerald-400 animate-pulse"></div>
              <p className="text-xs text-slate-200">สิทธิ์เจ้าหน้าที่: <span className="font-bold text-white text-sm block">Admin เทศบาลเมือง</span></p>
            </div>
          </div>
        </div>

        {/* Gorgeous Dashboard Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 md:gap-6">
          {[
            { title: 'ครุภัณฑ์ในระบบ', value: stats.total, color: 'border-l-blue-600 text-blue-600 bg-blue-50/40', bgIcon: '📦' },
            { title: 'สภาพปกติ', value: stats.audited, color: 'border-l-emerald-500 text-emerald-600 bg-emerald-50/40', bgIcon: '✅' },
            { title: 'ชำรุดเสียหาย', value: stats.broken, color: 'border-l-rose-500 text-rose-600 bg-rose-50/40', bgIcon: '🚨' },
            { title: 'ยังไม่ได้ตรวจสอบ', value: stats.pending, color: 'border-l-amber-500 text-amber-600 bg-amber-50/40', bgIcon: '⏳' }
          ].map((card, index) => (
            <div key={index} className={`bg-white rounded-2xl p-5 border border-slate-100 border-l-4 shadow-sm hover:shadow-md transition duration-200 relative overflow-hidden group ${card.color}`}>
              <div className="absolute right-2 bottom-0 text-5xl opacity-5 group-hover:scale-110 transition duration-200">{card.bgIcon}</div>
              <p className="text-slate-500 font-medium text-xs md:text-sm tracking-wide">{card.title}</p>
              <h2 className="text-3xl md:text-4xl font-black mt-2 text-slate-800 tracking-tight">{card.value} <span className="text-xs font-normal text-slate-400">รายการ</span></h2>
            </div>
          ))}
        </div>

        {/* Main Interface Layout */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          
          {/* ซ้าย/กลาง: ส่วนสแกนและกรอกฟอร์มตรวจข้อมูล (เด่นและกว้างขึ้น) */}
          <div className="lg:col-span-2 space-y-6">
            <div className="bg-white rounded-3xl shadow-sm border border-slate-100 p-5 md:p-6">
              
              {/* แถบหัวข้อ + กล่องค้นหาความเร็วสูง */}
              <div className="flex flex-col md:flex-row justify-between items-start md:items-center pb-5 border-b border-slate-100 gap-4">
                <div className="w-full md:flex-1">
                  <h2 className="text-lg font-bold text-slate-800 flex items-center gap-2">🔍 ค้นหา & ตรวจเช็คข้อมูล</h2>
                  <div className="mt-2.5 relative max-w-md group">
                    <span className="absolute inset-y-0 left-0 flex items-center pl-3.5 pointer-events-none text-slate-400 group-focus-within:text-blue-500 transition">🔎</span>
                    <input 
                      type="text" 
                      placeholder="พิมพ์คำค้นสั้นๆ เช่น mac, ipad, ชำรุด, 69..." 
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      className="border border-slate-200 rounded-xl pl-10 pr-4 py-2.5 text-sm w-full focus:ring-2 focus:ring-blue-500 focus:border-blue-500 focus:outline-none bg-[#f8fafc] transition shadow-inner"
                    />
                  </div>
                </div>

                <button 
                  onClick={() => setIsScanning(!isScanning)} 
                  className={`w-full md:w-auto px-5 py-3 rounded-xl shadow-md font-bold text-sm transition-all duration-200 text-white flex items-center justify-center gap-2 ${isScanning ? 'bg-rose-600 hover:bg-rose-700 shadow-rose-200' : 'bg-blue-600 hover:bg-blue-700 shadow-blue-200'}`}
                >
                  {isScanning ? '❌ ปิดกล้องสแกน' : '📷 สแกนด้วยคิวอาร์'}
                </button>
              </div>

              {/* หน้าจอกล้องสแกน */}
              {isScanning && (
                <div className="bg-black rounded-2xl overflow-hidden my-5 p-2 border border-slate-300 max-w-md mx-auto shadow-lg">
                  <div id="reader" className="w-full"></div>
                </div>
              )}

              {/* ฟอร์มกรอกบันทึกข้อมูลแบบสวยพรีเมียม */}
              {selectedAsset ? (
                <div className="mt-6 border border-slate-100 rounded-2xl p-5 bg-[#f8fafc] shadow-inner space-y-5 animate-fadeIn">
                  <div className="flex justify-between items-start flex-wrap gap-3 border-b border-slate-200 pb-4">
                    <div>
                      <span className="bg-blue-100 text-blue-700 text-[10px] font-bold px-2 py-0.5 rounded-md uppercase tracking-wider">{selectedAsset['Category']}</span>
                      <h3 className="text-xl font-black text-slate-800 mt-1">{selectedAsset['Asset Name']}</h3>
                      <p className="text-xs text-slate-500 font-medium mt-0.5">รหัสครุภัณฑ์ภายนอก: <span className="font-mono font-bold text-blue-600 bg-blue-50 px-1.5 py-0.5 rounded">{selectedAsset['Asset ID']}</span></p>
                    </div>
                    <span className={`px-3 py-1 rounded-full text-xs font-bold tracking-wide shadow-sm ${selectedAsset['Status'] === 'ปกติ' ? 'bg-emerald-100 text-emerald-800 border border-emerald-200' : 'bg-rose-100 text-rose-800 border border-rose-200'}`}>
                      สถานะเดิม: {selectedAsset['Status']}
                    </span>
                  </div>

                  {/* สรุปข้อมูลที่ตั้งและคนรับผิดชอบ */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="bg-white p-3.5 rounded-xl border border-slate-100 shadow-sm">
                      <p className="text-[11px] font-bold text-slate-400 uppercase">📍 สถานที่จัดวาง / แผนก</p>
                      <p className="text-sm font-bold text-slate-700 mt-1">{selectedAsset['Location'] || 'ไม่ระบุสถานที่'}</p>
                    </div>
                    <div className="bg-white p-3.5 rounded-xl border border-slate-100 shadow-sm">
                      <p className="text-[11px] font-bold text-slate-400 uppercase">👤 เจ้าหน้าที่ผู้รับผิดชอบดูแล</p>
                      <p className="text-sm font-bold text-slate-700 mt-1">{selectedAsset['Owner'] || 'ไม่มีผู้ครอบครอง'}</p>
                    </div>
                  </div>

                  {/* ส่วนฟอร์มแก้ไข */}
                  <div className="bg-white p-4 rounded-xl border border-slate-100 shadow-sm space-y-4">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">📋 อัปเดตสถานะการใช้งานใหม่</label>
                      <div className="flex gap-3">
                        {['ปกติ', 'ชำรุด', 'สูญหาย'].map((st) => (
                          <button
                            key={st}
                            type="button"
                            onClick={() => setEditStatus(st)}
                            className={`flex-1 py-2.5 text-xs font-bold rounded-xl border transition-all duration-150 ${editStatus === st ? 'bg-slate-800 border-slate-800 text-white shadow-md' : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'}`}
                          >
                            {st === 'ปกติ' ? '🟢 ปกติ' : st === 'ชำรุด' ? '🔴 ชำรุด' : '🟡 สูญหาย'}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">✍️ บันทึกรายละเอียดการตรวจเช็ค</label>
                      <textarea
                        rows={3}
                        placeholder="พิมพ์รายละเอียดเพิ่มเติมตรงนี้ เช่น หน้าจอแตก, ปุ่มกดยาก หรือ ตรวจสอบเรียบร้อยดี..."
                        value={editNote}
                        onChange={(e) => setEditNote(e.target.value)}
                        className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none bg-slate-50 shadow-inner"
                      />
                    </div>
                  </div>

                  {/* ปุ่มคำสั่งกดยกเลิก/บันทึก */}
                  <div className="flex justify-end gap-3 pt-2">
                    <button onClick={() => setSelectedAsset(null)} className="px-5 py-2.5 rounded-xl border border-slate-200 text-slate-500 text-xs font-bold hover:bg-slate-200 transition">ปิดหน้าฟอร์ม</button>
                    <button onClick={handleSaveInspection} className="bg-emerald-600 hover:bg-emerald-700 text-white px-6 py-2.5 rounded-xl text-xs font-bold shadow-md shadow-emerald-100 transition">💾 ยืนยันบันทึกข้อมูล</button>
                  </div>
                </div>
              ) : (
                <div className="bg-slate-50 border-2 border-dashed border-slate-200 rounded-3xl py-16 text-center text-slate-400 mt-6 shadow-inner">
                  <div className="text-5xl mb-3 animate-bounce">📋</div>
                  <h3 className="text-sm font-bold text-slate-600">พร้อมลงทะเบียนตรวจสอบ</h3>
                  <p className="text-xs text-slate-400 mt-1 max-w-xs mx-auto">ลองพิมพ์ค้นหา หรือ เอานิ้วจิ้มเลือกครุภัณฑ์ในตารางฝั่งขวา เพื่อดึงข้อมูลขึ้นมาบันทึกสถานะได้เลย</p>
                </div>
              )}
            </div>
          </div>

          {/* ขวา: ตารางรายชื่อทั้งหมดในระบบ (พร้อมระบบ Real-time Live Filter พิมพ์ปุ๊บตัดคัดกรองปั๊บ) */}
          <div className="lg:col-span-1">
            <div className="bg-white rounded-3xl shadow-sm border border-slate-100 p-5 h-[520px] flex flex-col">
              <div className="flex justify-between items-center mb-4">
                <div>
                  <h2 className="text-base font-black text-slate-800">📦 บัญชีรายชื่อครุภัณฑ์</h2>
                  <p className="text-[11px] text-slate-400 mt-0.5">พิมพ์ด้านซ้ายเพื่อกรองแบบสดๆ</p>
                </div>
                <span className="text-xs bg-slate-100 border border-slate-200 px-2.5 py-1 rounded-lg text-slate-600 font-mono font-bold">{filteredAssets.length} / {allAssets.length} ชิ้น</span>
              </div>
              
              {/* รายการเลื่อน Scroll ได้ */}
              <div className="overflow-y-auto flex-1 border border-slate-100 bg-[#f8fafc] rounded-2xl divide-y divide-slate-100 shadow-inner p-2 space-y-1.5">
                {filteredAssets.length > 0 ? (
                  filteredAssets.map((asset) => {
                    const assetId = asset['Asset ID'];
                    const assetName = asset['Asset Name'];
                    const assetStatus = asset['Status'];
                    const isCurrent = selectedAsset?.['Asset ID'] === assetId;
                    
                    return (
                      <div 
                        key={assetId}
                        onClick={() => handleSelectAsset(asset)}
                        className={`p-3 text-left rounded-xl cursor-pointer transition-all duration-150 border flex justify-between items-center ${isCurrent ? 'bg-white border-blue-500 shadow-md transform scale-[1.01]' : 'bg-white border-transparent hover:border-slate-200 hover:shadow-sm'}`}
                      >
                        <div className="min-w-0 pr-2">
                          <p className="text-xs font-black text-slate-800 truncate">{assetName}</p>
                          <p className="text-[10px] font-mono font-bold text-blue-500 mt-0.5">{assetId}</p>
                          <p className="text-[10px] text-slate-400 truncate mt-1">📍 {asset['Location'] || 'ไม่ระบุพิกัด'}</p>
                        </div>
                        <span className={`text-[10px] px-2 py-0.5 rounded-full font-extrabold tracking-wide ${assetStatus === 'ปกติ' ? 'bg-emerald-50 text-emerald-700 border border-emerald-100' : 'bg-rose-50 text-rose-700 border border-rose-100'}`}>
                          {assetStatus}
                        </span>
                      </div>
                    );
                  })
                ) : (
                  <div className="text-center py-16 text-xs font-bold text-slate-400">❌ ไม่พบสิ่งที่ตรงกับคำค้นหา...</div>
                )}
              </div>
            </div>
          </div>

        </div>

        {/* Footer */}
        <div className="text-center text-slate-400 text-xs pt-4">
          ระบบบริหารจัดการครุภัณฑ์กองคลังเทศบาลเมือง • ข้อมูลเชื่อมต่อผ่านระบบคลาวด์แบบปลอดภัย
        </div>
      </div>
    </div>
  );
}