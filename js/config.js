export const poseData = {
  upward_salute: { name: "Upward Salute", img: "upward_salute.png", holdTime: 5, benefit: "Improves posture & digestion." },
  warrior_ii: { name: "Warrior II", img: "warrior_ii.png", holdTime: 5, benefit: "Strengthens legs & core." },
  tree_pose: { name: "Tree Pose", img: "tree_pose.png", holdTime: 5, benefit: "Improves balance & focus." },
  mountain_pose: { name: "Mountain Pose", img: "mountain_pose.png", holdTime: 4, benefit: "Firms the abdomen & buttocks." },
  goddess_pose: { name: "Goddess Pose", img: "goddess_pose.png", holdTime: 5, benefit: "Tones lower body muscles." },
  chair_pose: { name: "Chair Pose", img: "chair_pose.png", holdTime: 6, benefit: "Strengthens ankles & thighs." },
  star_pose: { name: "Star Pose", img: "star_pose.png", holdTime: 5, benefit: "Expands chest & shoulders." }
};

export const plans = {
  back_pain: { title: "Back Pain Relief", poses: [ { id: 'mountain_pose', reps: 3 }, { id: 'upward_salute', reps: 3 } ], days: 30 },
  stress: { title: "Stress & Anxiety Relief", poses: [ { id: 'tree_pose', reps: 3 }, { id: 'star_pose', reps: 3 } ], days: 21 },
  diabetes: { title: "Diabetes Control Yoga", poses: [ { id: 'chair_pose', reps: 4 }, { id: 'tree_pose', reps: 3 } ], days: 45 },
  blood_pressure: { title: "Calm Blood Pressure Flow", poses: [ { id: 'mountain_pose', reps: 4 }, { id: 'goddess_pose', reps: 3 } ], days: 30 },
  heart_health: { title: "Heart Health Boosting", poses: [ { id: 'upward_salute', reps: 4 }, { id: 'star_pose', reps: 4 } ], days: 40 },
  weight_loss: { title: "Active Weight Loss", poses: [ { id: 'warrior_ii', reps: 5 }, { id: 'goddess_pose', reps: 4 } ], days: 60 },
  belly_fat: { title: "Belly Fat Reduction", poses: [ { id: 'chair_pose', reps: 6 }, { id: 'warrior_ii', reps: 4 } ], days: 60 }
};
