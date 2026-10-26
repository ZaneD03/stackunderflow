//REQUIRED FOR PROTOTYPE

//Emergency saving account (required)
    //After user reaches user defined goal,
    // user will be prompted whether to update goal to higher number
//Savings accounts, wishlists 
    // (unlocked after initial user defined goal for emergency savings is achieved)

import Button from 'react-bootstrap/Button';
import Form from 'react-bootstrap/Form';
import AppHeader from '../components/header';
import AccountHeader from '../components/accountHeader';
import AccountNode from '../components/accountNode';
import { Navigate, useParams } from "react-router-dom";
import { useEffect } from 'react';

//Temp values for prototype
let accountExists = true //whether or not account exists in backend... will need to make request to api / backend to see
let numAccounts = 0; //Number of non-emergency savings accounts and wishlists (0=only E savings)
let eSavingsName = "Emergency Savings Account" //title

let isSave1 = true;
let nodeName1 = "Christmas Savings";
let isSave2 = false;
let nodeName2 = "Garage Wishlist";

// general flow: retrieve account id from whatever page called this, then fetch from the backend the specific data of that page

// this function will communicate with the frontend to retrieve the data for the data, if the account doesn't exist, navigate back to /accounts 
function getAccountInfo() {

}

function Account({isSave}) {
    useEffect(() => { //useEffect to retrieve api data upon mount
        
    }, []);
    
    const { accountId } = useParams();

    if(accountId === '12345'){ //(0=no E savings initialized)
            return (
            <div>
                <AppHeader />
                 <AccountHeader isSave = {true} headerName = {'Christmas Savings'} useSavings={false}/>
            </div>
        );
    }else if (accountId === '123456') {
                    return (
            <div>
                <AppHeader />
                 <AccountHeader isSave = {true} headerName = {'Garage Wishlist'} useSavings={false}/>
            </div>
        );
    }
    else { // (1=E savings but goal has not been reached) 
        return <Navigate to="/accounts" replace />
    }
  
    return (
    <AppHeader />
  );
}

export default Account;